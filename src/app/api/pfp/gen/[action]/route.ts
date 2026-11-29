import { and, eq } from 'drizzle-orm';

import { db } from '@/core/db';
import { aiTask } from '@/config/db/schema';
import { genPrompt, parseGenSettings, PFP_GEN_MODEL, PFP_GEN_SCENE, validGenId } from '@/config/pfp-generator';
import { AIMediaType, AITaskStatus } from '@/extensions/ai';
import { createAITask, findAITaskById } from '@/shared/models/ai_task';
import { getRemainingCredits } from '@/shared/models/credit';
import { getUserInfo } from '@/shared/models/user';
import {
  budgetLeft,
  genConfig,
  genTaskView,
  listGenTasks,
  outputKey,
  ownedGenTask,
  readGenFile,
  refreshGenTask,
  submitGenTask,
  USER_DAILY_LIMIT,
  USER_RUNNING_LIMIT,
  userLimits,
} from '@/shared/services/pfp-gen';

export const maxDuration = 60;
const H = { 'Cache-Control': 'private, no-store' };
const ok = (data: unknown) => Response.json({ code: 0, data }, { headers: H });
const fail = (message: string, status = 400) => Response.json({ code: -1, message }, { status, headers: H });
const KNOWN = ['not_found', 'invalid_settings', 'description_required', 'prompt_blocked', 'provider_not_configured'];

type Ctx = { params: Promise<{ action: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const { action } = await params;
  try {
    const user = await getUserInfo();
    if (action === 'me') {
      const c = await genConfig();
      if (!user) return ok({ signedIn: false, cost: c.cost, ready: c.ready });
      return ok({ signedIn: true, emailVerified: !!user.emailVerified, credits: await getRemainingCredits(user.id), cost: c.cost, ready: c.ready });
    }
    if (!user) return fail('auth_required', 401);
    if (action === 'list') return ok((await listGenTasks(user.id)).map(genTaskView));
    if (action === 'file') {
      const url = new URL(req.url);
      const id = url.searchParams.get('id');
      if (!validGenId(id)) return fail('not_found', 404);
      const task = await ownedGenTask(id, user.id);
      if (task.status !== AITaskStatus.SUCCESS) return fail('not_ready');
      const body = await readGenFile(outputKey(user.id, task.id));
      return new Response(new Uint8Array(body), {
        headers: {
          ...H,
          'Content-Type': 'image/png',
          'Content-Disposition': `${url.searchParams.has('download') ? 'attachment' : 'inline'}; filename="pfphive-${task.id.slice(0, 8)}.png"`,
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }
    return fail('not_found', 404);
  } catch (e) {
    const m = e instanceof Error ? e.message : '';
    return KNOWN.includes(m) ? fail(m, m === 'not_found' ? 404 : 400) : fail('request_failed');
  }
}

export async function POST(req: Request, { params }: Ctx) {
  const { action } = await params;
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(req.url).origin) return fail('invalid_origin', 403);
  try {
    const user = await getUserInfo();
    if (!user) return fail('auth_required', 401);
    const body = await req.json().catch(() => ({}));

    if (action === 'generate') {
      if (!validGenId(body.requestId)) return fail('invalid_request');
      const settings = parseGenSettings(body);
      const existing = await findAITaskById(body.requestId);
      if (existing) return ok(genTaskView(await ownedGenTask(body.requestId, user.id)));

      const c = await genConfig();
      if (!c.ready) return fail('generation_not_configured', 503);
      if (!user.emailVerified) return fail('email_verification_required', 403);
      const lim = await userLimits(user.id);
      if (lim.running >= USER_RUNNING_LIMIT) return fail('too_many_running', 429);
      if (lim.today >= USER_DAILY_LIMIT) return fail('daily_limit', 429);
      if ((await budgetLeft(c.dailyBudgetUsd)) <= 0) return fail('busy_try_later', 503);
      if ((await getRemainingCredits(user.id)) < c.cost) return fail('insufficient_credits', 402);

      let task;
      try {
        task = await createAITask({
          id: body.requestId,
          userId: user.id,
          mediaType: AIMediaType.IMAGE,
          provider: 'apimart',
          model: PFP_GEN_MODEL,
          prompt: genPrompt(settings),
          options: JSON.stringify(settings),
          status: AITaskStatus.PENDING,
          costCredits: c.cost,
          scene: PFP_GEN_SCENE,
        });
      } catch (error) {
        const again = await findAITaskById(body.requestId);
        if (again && again.userId === user.id && again.scene === PFP_GEN_SCENE) return ok(genTaskView(again));
        throw error;
      }
      try {
        await submitGenTask(task, c.key);
      } catch {
        /* a timeout keeps the task; polling retries with the same idempotency key */
      }
      return ok(genTaskView((await findAITaskById(task.id))!));
    }

    if (!validGenId(body.id)) return fail('invalid_request');
    const task = await ownedGenTask(body.id, user.id);
    if (action === 'query') return ok(genTaskView(await refreshGenTask(task)));
    if (action === 'delete') {
      if (![AITaskStatus.SUCCESS, AITaskStatus.FAILED].includes(task.status as AITaskStatus)) return fail('task_running');
      await db()
        .update(aiTask)
        .set({ deletedAt: new Date() })
        .where(and(eq(aiTask.id, task.id), eq(aiTask.userId, user.id)));
      return ok({ deleted: true });
    }
    return fail('not_found', 404);
  } catch (e) {
    const m = e instanceof Error ? e.message : '';
    if (/insufficient/i.test(m)) return fail('insufficient_credits', 402);
    if (KNOWN.includes(m)) return fail(m);
    console.error('pfp gen request failed', e instanceof Error ? e.name : 'error');
    return fail('request_failed');
  }
}
