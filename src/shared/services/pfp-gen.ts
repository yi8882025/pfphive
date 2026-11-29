import 'server-only';

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

import { and, count, desc, eq, gte, inArray, isNull, ne } from 'drizzle-orm';
import sharp from 'sharp';

import { db } from '@/core/db';
import { aiTask, config } from '@/config/db/schema';
import { genPrompt, genSize, parseGenSettings, PFP_GEN_COST_USD, PFP_GEN_MODEL, PFP_GEN_SCENE } from '@/config/pfp-generator';
import { AITaskStatus } from '@/extensions/ai';
import { findAITaskById, updateAITaskById, type AITask } from '@/shared/models/ai_task';

import { getImageEdit, getPrivateStorage } from './apparel';

export const USER_RUNNING_LIMIT = 2;
export const USER_DAILY_LIMIT = 50;

/**
 * Admin settings: apimart_api_key, pfp_credits_per_image (default 1), pfp_daily_budget_usd (default 3).
 * Read straight from the table (like readApimartApiKey) so a changed key or budget applies at once
 * instead of waiting for the cached settings to revalidate. Env vars still win, as elsewhere.
 */
export async function genConfig() {
  const names = ['apimart_api_key', 'pfp_credits_per_image', 'pfp_daily_budget_usd'];
  const rows = (await db().select().from(config).where(inArray(config.name, names))) as Array<{ name: string; value: string | null }>;
  const c: Record<string, string> = Object.fromEntries(rows.map((r) => [r.name, (r.value ?? '').trim()]));
  for (const n of names) if (process.env[n.toUpperCase()]) c[n] = process.env[n.toUpperCase()]!.trim();
  const rawCost = Number(c.pfp_credits_per_image || 1);
  const rawBudget = Number(c.pfp_daily_budget_usd || 3);
  return {
    key: c.apimart_api_key || '',
    cost: Number.isSafeInteger(rawCost) && rawCost > 0 ? rawCost : 1,
    dailyBudgetUsd: Number.isFinite(rawBudget) && rawBudget >= 0 ? rawBudget : 3,
    ready: !!c.apimart_api_key,
  };
}

const startOfUtcDay = () => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
};

/** Site-wide spend guard: tasks today that were not refunded, times the measured unit cost. */
export async function budgetLeft(dailyBudgetUsd: number) {
  const [row] = await db()
    .select({ n: count() })
    .from(aiTask)
    .where(and(eq(aiTask.scene, PFP_GEN_SCENE), gte(aiTask.createdAt, startOfUtcDay()), ne(aiTask.status, AITaskStatus.FAILED)));
  return dailyBudgetUsd - Number(row?.n ?? 0) * PFP_GEN_COST_USD;
}

export async function userLimits(userId: string) {
  const mine = and(eq(aiTask.userId, userId), eq(aiTask.scene, PFP_GEN_SCENE));
  const [[running], [today]] = await Promise.all([
    db()
      .select({ n: count() })
      .from(aiTask)
      .where(and(mine, inArray(aiTask.status, [AITaskStatus.PENDING, AITaskStatus.PROCESSING]))),
    db()
      .select({ n: count() })
      .from(aiTask)
      .where(and(mine, gte(aiTask.createdAt, startOfUtcDay()))),
  ]);
  return { running: Number(running?.n ?? 0), today: Number(today?.n ?? 0) };
}

/* ---------- private storage (R2 in production, work/private locally) ---------- */

const local = () => process.env.NODE_ENV !== 'production' && process.env.ANIME_LOCAL_STORAGE === 'true';
export const outputKey = (userId: string, id: string) => `pfp-gen/${userId}/${id}.png`;
function safePath(key: string) {
  if (!/^pfp-gen\/[a-zA-Z0-9-]+\/[a-f0-9-]{36}\.png$/.test(key)) throw new Error('invalid_file');
  return resolve(process.cwd(), 'work/private', key);
}
async function putFile(key: string, body: Buffer) {
  const path = safePath(key);
  if (local()) {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, body, { mode: 0o600 });
    return;
  }
  const { storage, bucket } = await getPrivateStorage();
  const result = await storage.uploadFile({ key, body, bucket, contentType: 'image/png' });
  if (!result.success) throw new Error('storage_failed');
}
export async function readGenFile(key: string) {
  const path = safePath(key);
  if (local()) return readFile(path);
  const { storage, bucket } = await getPrivateStorage();
  const result = await storage.getObject({ key, bucket });
  if (!result.ok) throw new Error('file_not_found');
  return Buffer.from(await result.arrayBuffer());
}

/* ---------- tasks ---------- */

export async function ownedGenTask(id: string, userId: string) {
  const task = await findAITaskById(id);
  if (!task || task.userId !== userId || task.scene !== PFP_GEN_SCENE || task.deletedAt) throw new Error('not_found');
  return task;
}

export function genTaskView(task: AITask) {
  const o = JSON.parse(task.options || '{}');
  return {
    id: task.id,
    status: task.status,
    format: o.format ?? 'pfp',
    style: o.style,
    subject: o.subject,
    mood: o.mood,
    color: o.color,
    description: o.description ?? '',
    createdAt: task.createdAt,
    cost: task.costCredits,
    url: task.status === AITaskStatus.SUCCESS ? `/api/pfp/gen/file?id=${task.id}` : null,
    error: task.status === AITaskStatus.FAILED ? 'Generation failed. Your credit was returned.' : null,
  };
}

export async function listGenTasks(userId: string) {
  return db()
    .select()
    .from(aiTask)
    .where(and(eq(aiTask.userId, userId), eq(aiTask.scene, PFP_GEN_SCENE), isNull(aiTask.deletedAt)))
    .orderBy(desc(aiTask.createdAt))
    .limit(60) as Promise<AITask[]>;
}

export async function submitGenTask(task: AITask, key: string) {
  const settings = parseGenSettings(JSON.parse(task.options || '{}'));
  const response = await fetch('https://api.apimart.ai/v1/images/generations', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': task.id,
      'X-APIMart-Response-Version': '2026-07-27',
    },
    body: JSON.stringify({ model: PFP_GEN_MODEL, prompt: genPrompt(settings), size: genSize(settings), resolution: '1K', n: 1 }),
    signal: AbortSignal.timeout(45000),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    // 4xx is a definite rejection (refunds the credit); 5xx/timeout may have been accepted, so retry later.
    if (response.status >= 400 && response.status < 500) {
      await updateAITaskById(task.id, { status: AITaskStatus.FAILED, taskInfo: JSON.stringify({ errorMessage: 'Provider rejected generation' }) });
      return;
    }
    throw new Error('provider_unavailable');
  }
  const id = body?.data?.id || body?.data?.[0]?.task_id || body?.data?.task_id;
  if (typeof id !== 'string') throw new Error('provider_unavailable');
  await updateAITaskById(task.id, { taskId: id, status: AITaskStatus.PROCESSING });
}

export async function refreshGenTask(task: AITask) {
  if ([AITaskStatus.SUCCESS, AITaskStatus.FAILED].includes(task.status as AITaskStatus)) return task;
  const { key } = await genConfig();
  if (!key) throw new Error('provider_not_configured');
  if (!task.taskId) {
    if (Date.now() - new Date(task.createdAt).getTime() > 60 * 60 * 1000) {
      await updateAITaskById(task.id, { status: AITaskStatus.FAILED, taskInfo: JSON.stringify({ errorMessage: 'Submission expired' }) });
      return (await findAITaskById(task.id))!;
    }
    await submitGenTask(task, key);
    return (await findAITaskById(task.id))!;
  }
  const state = await getImageEdit(key, task.taskId);
  if (state.status === 'failed') {
    await updateAITaskById(task.id, { status: AITaskStatus.FAILED, taskInfo: JSON.stringify({ errorMessage: 'Provider generation failed' }) });
  } else if (state.status === 'success') {
    const url = new URL(state.imageUrl);
    if (url.protocol !== 'https:') throw new Error('invalid_provider_result');
    const response = await fetch(url, { signal: AbortSignal.timeout(30000), redirect: 'error' });
    if (!response.ok) throw new Error('result_download_failed');
    const buf = Buffer.from(await response.arrayBuffer());
    if (buf.length > 30 * 1024 * 1024) throw new Error('result_too_large');
    const result = await sharp(buf, { limitInputPixels: 40_000_000 }).rotate().png().toBuffer({ resolveWithObject: true });
    const key = outputKey(task.userId, task.id);
    await putFile(key, result.data);
    await updateAITaskById(task.id, {
      status: AITaskStatus.SUCCESS,
      options: JSON.stringify({ ...JSON.parse(task.options || '{}'), outputKey: key, width: result.info.width, height: result.info.height }),
      durationMs: Date.now() - new Date(task.createdAt).getTime(),
    });
  }
  return (await findAITaskById(task.id))!;
}
