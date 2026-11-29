import { recordEvent } from '@/shared/services/user-events';
import { actualProviderCost } from '@/shared/lib/apparel-failure';
import { and, count, desc, eq, gte, isNull, like, ne } from 'drizzle-orm';
import sharp from 'sharp';

import { db } from '@/core/db';
import { aiTask } from '@/config/db/schema';
import {
  APIMART_BASE_URL,
  ApparelSettings,
  ApparelTool,
  AspectRatio,
  canvasSize,
  models,
  output,
  ReferenceKind,
  paddingFill,
  rateLimit,
  signedUrlSeconds,
  solidBackgrounds,
  upload,
  ProcessingMode,
  processingModes,
} from '@/config/apparel';
import type { OnModelSettings } from '@/config/onmodel';
import { getAllConfigs } from '@/shared/models/config';
import { getStorageServiceWithConfigs } from '@/shared/services/storage';

/**
 * Options stored in ai_task.options for an apparel job.
 */
export interface ApparelTaskOptions {
  // 'recolor': the clothes color changer (src/config/recolor.ts);
  // 'onmodel': the AI fashion model tool (src/config/onmodel.ts)
  tool: ApparelTool | 'recolor' | 'onmodel';
  processingMode?: ProcessingMode;
  settings: ApparelSettings;
  inputKey: string;
  // optional extra photos of the same garment, sent after the main one
  references?: { kind: ReferenceKind; key: string }[];
  recolor?: {
    // target colour; for a swatch, the colour measured from it
    hex: string;
    keepPrint: boolean;
    // the source's solid background, painted back after recolouring
    paint?: string;
    swatchKey?: string;
    // the finished image it was made from, when not an upload
    sourceTaskId?: string;
    // set when the result is ready
    calibrated?: boolean;
  };
  onmodel?: OnModelSettings & {
    // preset model id (public/models/<id>.jpg)
    model: string;
    sourceTaskId?: string;
  };
  outputKey?: string;
  outputFormat?: 'jpg' | 'png';
  width?: number;
  height?: number;
}

export const APPAREL_SCENE_PREFIX = 'apparel-';

export function apparelScene(tool: ApparelTool) {
  return `${APPAREL_SCENE_PREFIX}${tool}`;
}

export function parseTaskOptions(
  raw: string | null
): ApparelTaskOptions | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ApparelTaskOptions;
  } catch {
    return null;
  }
}

/**
 * Private storage: every original and result lives in a bucket that has no
 * public access. Readers get short-lived signed urls or a streamed response
 * from an owner-checked route.
 */
export async function getPrivateStorage() {
  const configs = await getAllConfigs();
  const bucket = configs.r2_private_bucket;
  if (!bucket) {
    throw new Error('private storage is not configured');
  }
  return { storage: getStorageServiceWithConfigs(configs), bucket, configs };
}

export function inputKeyPrefix(userId: string) {
  return `apparel/${userId}/input/`;
}

export function outputKeyFor(userId: string, taskId: string, ext: string) {
  return `apparel/${userId}/output/${taskId}.${ext}`;
}

export async function signPrivateUrl(key: string, expiresIn: number) {
  const { storage, bucket } = await getPrivateStorage();
  return storage.getSignedUrl({ key, bucket, expiresIn });
}

/** Read one private file (an upload or a result) into memory. */
export async function readPrivateObject(key: string) {
  const { storage, bucket } = await getPrivateStorage();
  const object = await storage.getObject({ key, bucket });
  if (!object.ok) {
    throw new Error(`private object read failed: ${object.status}`);
  }
  return Buffer.from(await object.arrayBuffer());
}

export async function getPreviewUrl(key: string) {
  // Never expose a signed clean output URL, including when an output is used
  // as the input for a follow-up tool. The route rechecks the account on every read.
  const result = /^apparel\/[^/]+\/output\/([a-zA-Z0-9-]+)\.(jpg|png)$/.exec(
    key
  );
  if (result) return `/api/apparel/preview?id=${encodeURIComponent(result[1])}`;
  if (!/^apparel\/[^/]+\/input\/[a-zA-Z0-9-]+\.jpg$/.test(key))
    throw new Error('Invalid preview key');
  return signPrivateUrl(key, signedUrlSeconds.preview);
}

export async function getApimartKey() {
  const configs = await getAllConfigs();
  if (!configs.apimart_api_key) {
    throw new Error('image provider is not configured');
  }
  return configs.apimart_api_key as string;
}

async function apimart(path: string, apiKey: string, init: RequestInit = {}) {
  const resp = await fetch(`${APIMART_BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...init.headers,
    },
    signal: AbortSignal.timeout(30_000),
  });
  const data = await resp.json().catch(() => null);
  if (!resp.ok) {
    const message = data?.error?.message || `status ${resp.status}`;
    // 402 is an empty provider balance, never the user's credits
    throw new Error(`apimart ${path} failed: ${message}`);
  }
  return data;
}

/**
 * Start a GPT Image 2.5 edit. The first url is the main photo; the others
 * are reference photos of the same garment. Returns APIMart's task id.
 */
export async function startImageEdit(
  apiKey: string,
  prompt: string,
  imageUrls: string[],
  aspectRatio: AspectRatio,
  processingMode: ProcessingMode = 'basic'
) {
  const model = processingModes[processingMode];
  const data = await apimart('/images/generations', apiKey, {
    method: 'POST',
    body: JSON.stringify({
      model: model.model,
      version: model.version,
      prompt,
      image_urls: imageUrls,
      size: aspectRatio,
      resolution: model.resolution,
      n: 1,
    }),
  });
  const taskId = data?.data?.[0]?.task_id || data?.data?.id;
  if (!taskId) {
    throw new Error('apimart returned no task id');
  }
  return taskId as string;
}

export type ImageEditState =
  | { status: 'pending' }
  | { status: 'failed'; reason: string; costUsd: number | null }
  | { status: 'success'; imageUrl: string; costUsd: number | null };

export async function getImageEdit(
  apiKey: string,
  taskId: string
): Promise<ImageEditState> {
  const data = (await apimart(`/tasks/${encodeURIComponent(taskId)}`, apiKey))
    ?.data;
  if (data?.status === 'failed') {
    return {
      status: 'failed',
      reason: data?.error?.message || 'provider failed',
      costUsd: actualProviderCost(data?.cost),
    };
  }
  if (data?.status !== 'completed') {
    return { status: 'pending' };
  }
  const imageUrl = data?.result?.images?.[0]?.url?.[0];
  if (!imageUrl) {
    return {
      status: 'failed',
      reason: 'no image in result',
      costUsd: actualProviderCost(data?.cost),
    };
  }
  const cost = actualProviderCost(data?.cost);
  return {
    status: 'success',
    imageUrl,
    costUsd: cost,
  };
}

/**
 * Count the user's apparel generations inside the rate-limit window.
 */
export async function isRateLimited(userId: string) {
  const since = new Date(Date.now() - rateLimit.windowMinutes * 60 * 1000);
  const [row] = await db()
    .select({ count: count() })
    .from(aiTask)
    .where(
      and(
        eq(aiTask.userId, userId),
        like(aiTask.scene, `${APPAREL_SCENE_PREFIX}%`),
        gte(aiTask.createdAt, since)
      )
    );
  return (row?.count || 0) >= rateLimit.maxGenerations;
}

export type UploadCheck =
  | { ok: true; body: Buffer; width: number; height: number }
  | { ok: false; code: 'type' | 'size' | 'small' | 'invalid' };

/**
 * Validate an upload on the server and normalise it: apply EXIF rotation,
 * strip metadata (including location) and store it as JPEG.
 */
export async function checkAndNormaliseUpload(
  file: File
): Promise<UploadCheck> {
  if (!upload.mimeTypes.includes(file.type)) {
    return { ok: false, code: 'type' };
  }
  if (file.size > upload.maxBytes) {
    return { ok: false, code: 'size' };
  }

  const input = Buffer.from(await file.arrayBuffer());
  try {
    const meta = await sharp(input).metadata();
    if (!meta.format || !['jpeg', 'png', 'webp'].includes(meta.format)) {
      return { ok: false, code: 'type' };
    }
    // orientation 5-8 swaps width and height
    const swap = (meta.orientation || 1) >= 5;
    const width = (swap ? meta.height : meta.width) || 0;
    const height = (swap ? meta.width : meta.height) || 0;
    if (Math.min(width, height) < upload.minShortSide) {
      return { ok: false, code: 'small' };
    }

    const body = await sharp(input)
      .rotate()
      .resize({
        width: 4096,
        height: 4096,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 95 })
      .toBuffer();

    return { ok: true, body, width, height };
  } catch {
    return { ok: false, code: 'invalid' };
  }
}

async function downloadImage(url: string) {
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`result download failed: ${resp.status}`);
  }
  return Buffer.from(await resp.arrayBuffer());
}

export interface ProcessedResult {
  body: Buffer;
  ext: 'jpg';
  contentType: string;
  width: number;
  height: number;
}

/**
 * Turn the model output into a listing-ready file: garment centred on the
 * chosen ratio with consistent padding, 2048px on the short edge.
 *
 * Both processing modes use this same output canvas. Basic begins with a 1K
 * source; standard begins with 2K. Scaling does not add missing garment detail.
 */
export async function processResult(
  resultUrl: string,
  settings: ApparelSettings
): Promise<ProcessedResult> {
  const { width, height } = canvasSize(settings.aspectRatio);
  const fill = paddingFill[settings.padding];
  const box = {
    width: Math.round(width * fill),
    height: Math.round(height * fill),
  };
  const result = (body: Buffer): ProcessedResult => ({
    body,
    ext: 'jpg',
    contentType: 'image/jpeg',
    width,
    height,
  });

  const source = await downloadImage(resultUrl);
  const color = solidBackgrounds[settings.background];

  // the model draws in the chosen ratio; keep its composition and only
  // scale it to the output size
  const keepFrame = async () =>
    result(
      await sharp(source)
        .resize({ width, height, fit: 'cover', position: 'centre' })
        .jpeg({ quality: output.jpegQuality })
        .toBuffer()
    );

  // textured surfaces
  if (!color) {
    return keepFrame();
  }

  // solid colour: trim the model's margins, re-centre with fixed padding.
  // The model always draws on white (its light grays drift and gradient);
  // other colours replace that white here
  const painted =
    color === '#ffffff' ? source : await paintWhiteBackground(source, color);
  const trimmed = await sharp(painted)
    .flatten({ background: color })
    .trim({ background: color, threshold: 18 })
    .toBuffer();

  // the model sometimes paints its own backdrop (a gray gradient, a card)
  // that trim can't remove; its corners then don't match the colour and
  // would show as a box, so keep the model's own frame instead
  if (!(await cornersMatch(trimmed, color))) {
    return keepFrame();
  }

  const garment = await sharp(trimmed)
    .resize({ ...box, fit: 'inside' })
    .toBuffer();
  return result(
    await sharp({
      create: { width, height, channels: 3, background: color },
    })
      .composite([{ input: garment, gravity: 'centre' }])
      .jpeg({ quality: output.jpegQuality })
      .toBuffer()
  );
}

/**
 * A model photo as the final file: the model draws in the chosen ratio, so
 * it is only scaled to the output canvas (no trim or padding around a
 * person).
 */
export async function processFramedResult(
  resultUrl: string,
  aspectRatio: AspectRatio
): Promise<ProcessedResult> {
  const { width, height } = canvasSize(aspectRatio);
  const body = await sharp(await downloadImage(resultUrl))
    .resize({ width, height, fit: 'cover', position: 'centre' })
    .jpeg({ quality: output.jpegQuality })
    .toBuffer();
  return { body, ext: 'jpg', contentType: 'image/jpeg', width, height };
}

/**
 * Repaint the white background around the garment in another colour: a
 * flood fill from the image edges through near-white pixels, so white
 * inside the garment (a print, a white shirt behind its outline) is kept.
 */
async function paintWhiteBackground(image: Buffer, hex: string) {
  const { data, info } = await sharp(image)
    .flatten({ background: '#ffffff' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const [r, g, b] = hexToRgb(hex);
  const isWhite = (p: number) => {
    const i = p * 3;
    return (
      Math.min(data[i], data[i + 1], data[i + 2]) >= 245 &&
      Math.max(data[i], data[i + 1], data[i + 2]) -
        Math.min(data[i], data[i + 1], data[i + 2]) <=
        8
    );
  };
  const seen = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const push = (p: number) => {
    if (!seen[p] && isWhite(p)) {
      seen[p] = 1;
      queue[tail++] = p;
    }
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }
  while (head < tail) {
    const p = queue[head++];
    const i = p * 3;
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    const x = p % w;
    if (x > 0) push(p - 1);
    if (x < w - 1) push(p + 1);
    if (p >= w) push(p - w);
    if (p < w * (h - 1)) push(p + w);
  }
  return sharp(data, { raw: { width: w, height: h, channels: 3 } })
    .png()
    .toBuffer();
}

function hexToRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// true when all four corners are within a few levels of the target colour
async function cornersMatch(image: Buffer, hex: string, tolerance = 10) {
  const { data, info } = await sharp(image)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const target = hexToRgb(hex);
  const { width: w, height: h, channels } = info;
  return [
    [0, 0],
    [w - 1, 0],
    [0, h - 1],
    [w - 1, h - 1],
  ].every(([x, y]) => {
    const i = (y * w + x) * channels;
    return target.every((v, c) => Math.abs(data[i + c] - v) <= tolerance);
  });
}

export function usdToMicros(usd: number) {
  return Math.round(usd * 1_000_000);
}

/**
 * The user's apparel images, newest first.
 */
export async function getUserApparelTasks(
  userId: string,
  limit = 60,
  scene?: string
): Promise<(typeof aiTask.$inferSelect)[]> {
  return db()
    .select()
    .from(aiTask)
    .where(
      and(
        eq(aiTask.userId, userId),
        scene
          ? eq(aiTask.scene, scene)
          : like(aiTask.scene, `${APPAREL_SCENE_PREFIX}%`),
        isNull(aiTask.deletedAt)
      )
    )
    .orderBy(desc(aiTask.createdAt))
    .limit(limit);
}

/**
 * Delete one of the user's images: the result file, the original photo
 * and any reference photos unless another image made with Try again still
 * uses them, and the task from My images. Credit and ledger records stay for accounting.
 */
export async function deleteUserApparelTask(userId: string, id: string) {
  const [task] = await db()
    .select()
    .from(aiTask)
    .where(and(eq(aiTask.id, id), isNull(aiTask.deletedAt)));
  if (
    !task ||
    task.userId !== userId ||
    !task.scene.startsWith(APPAREL_SCENE_PREFIX)
  ) {
    return false;
  }

  const options = parseTaskOptions(task.options);
  const { storage, bucket } = await getPrivateStorage();

  if (options?.outputKey) {
    await storage.deleteObject({ key: options.outputKey, bucket });
  }
  const photos = [
    options?.inputKey,
    ...(options?.references || []).map((r) => r.key),
    options?.recolor?.swatchKey,
  ].filter((key): key is string => !!key);
  for (const key of photos) {
    const [shared] = await db()
      .select({ id: aiTask.id })
      .from(aiTask)
      .where(
        and(
          eq(aiTask.userId, userId),
          ne(aiTask.id, id),
          isNull(aiTask.deletedAt),
          like(aiTask.options, `%${key}%`)
        )
      )
      .limit(1);
    if (!shared) {
      await storage.deleteObject({ key, bucket });
    }
  }

  await db()
    .update(aiTask)
    .set({ deletedAt: new Date() })
    .where(eq(aiTask.id, id));
  await recordEvent({
    kind: 'delete',
    userId,
    detail: {
      taskId: id,
      tool: task.scene.replace('apparel-', ''),
      scope: 'single',
    },
  });
  return true;
}
