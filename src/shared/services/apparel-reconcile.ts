import { hasImageDownloadAccess } from '@/shared/services/purchase-access';
import { classifyApparelFailure } from '@/shared/lib/apparel-failure';
import { models } from '@/config/apparel';
import { AITaskStatus } from '@/extensions/ai';
import { respData, respErr } from '@/shared/lib/resp';
import {
  type AITask,
  findAITaskById,
  updateAITaskById,
} from '@/shared/models/ai_task';
import {
  getApimartKey,
  getImageEdit,
  getPreviewUrl,
  getPrivateStorage,
  outputKeyFor,
  parseTaskOptions,
  processFramedResult,
  processResult,
  usdToMicros,
} from '@/shared/services/apparel';
import { processRecolorResult } from '@/shared/services/recolor';

const MAX_TASK_MS = 10 * 60 * 1000;
/** Shared by owner polling and the server sweeper. Never exposes provider URLs. */
const defaultTransport = {
  getApimartKey,
  getImageEdit,
  getPrivateStorage,
  processResult,
  processFramedResult,
  processRecolorResult,
};
export async function reconcileApparelTask(
  task: AITask,
  transport = defaultTransport
): Promise<Response> {
  const options = parseTaskOptions(task.options);
  if (!options) {
    return respErr('not_found');
  }

  if (task.status === AITaskStatus.SUCCESS && options.outputKey) {
    return respData({
      id: task.id,
      status: task.status,
      url: await getPreviewUrl(options.outputKey),
      canDownload: await hasImageDownloadAccess(task.userId, task.id),
      width: options.width,
      height: options.height,
      ...(options.recolor ? { calibrated: !!options.recolor.calibrated } : {}),
    });
  }

  if (task.status === AITaskStatus.SUCCESS)
    return respErr('result_unavailable');

  if (task.status === AITaskStatus.FAILED) {
    return respData({ id: task.id, status: task.status });
  }

  let providerCost: number | null = null;
  const fail = async (
    reason: string,
    stage: 'provider' | 'postprocess' | 'other' = 'other'
  ) => {
    console.error('apparel task failed', task.id, reason);
    const saved = await updateAITaskById(task.id, {
      status: AITaskStatus.FAILED,
      creditId: task.creditId,
      taskInfo: JSON.stringify({ errorMessage: reason }),
      failureReason: classifyApparelFailure(reason, stage),
      ...(providerCost !== null
        ? { apiCostMicros: usdToMicros(providerCost), apiCostActual: true }
        : {}),
      durationMs: Date.now() - new Date(task.createdAt).getTime(),
    });
    return reconcileApparelTask(saved, transport);
  };

  // jobs started on the previous provider can't be looked up any more
  if (task.provider !== models.edit.provider) {
    return fail('started on a retired provider');
  }

  let state;
  try {
    state = await transport.getImageEdit(
      await transport.getApimartKey(),
      task.taskId || ''
    );
  } catch (error) {
    // A transient polling error must not refund a provider job still running.
    if (Date.now() - new Date(task.createdAt).getTime() > MAX_TASK_MS) {
      return fail('timed out');
    }
    throw error;
  }

  if (state.status === 'failed') {
    providerCost = state.costUsd;
    return fail(state.reason, 'provider');
  }

  if (state.status === 'pending') {
    if (Date.now() - new Date(task.createdAt).getTime() > MAX_TASK_MS) {
      return fail('timed out');
    }
    if (task.status !== AITaskStatus.PROCESSING) {
      await updateAITaskById(task.id, { status: AITaskStatus.PROCESSING });
    }
    return respData({ id: task.id, status: AITaskStatus.PROCESSING });
  }

  providerCost = state.costUsd;
  // A removed task still needs financial reconciliation, but must not recreate
  // a photo the user has deleted. Check again after the provider round trip.
  const current = await findAITaskById(task.id);
  if (!current) return respErr('not_found');
  if (current.deletedAt) {
    const saved = await updateAITaskById(task.id, {
      status: AITaskStatus.SUCCESS,
      taskInfo: JSON.stringify({ status: 'COMPLETED', deleted: true }),
      taskResult: null,
      durationMs: Date.now() - new Date(task.createdAt).getTime(),
      ...(state.costUsd !== null
        ? { apiCostMicros: usdToMicros(state.costUsd), apiCostActual: true }
        : {}),
    });
    return respData({ id: task.id, status: saved.status });
  }
  if (
    [AITaskStatus.SUCCESS, AITaskStatus.FAILED].includes(
      current.status as AITaskStatus
    )
  )
    return reconcileApparelTask(current, transport);
  let processed;
  try {
    processed =
      options.tool === 'recolor' && options.recolor
        ? await transport.processRecolorResult(
            state.imageUrl,
            options.settings.aspectRatio,
            options.recolor.hex,
            options.recolor.paint
          )
        : options.tool === 'onmodel'
          ? await transport.processFramedResult(
              state.imageUrl,
              options.settings.aspectRatio
            )
          : await transport.processResult(state.imageUrl, options.settings);
  } catch (e: any) {
    return fail(e?.message || 'post-processing failed', 'postprocess');
  }

  try {
    const { storage, bucket } = await transport.getPrivateStorage();
    const outputKey = outputKeyFor(task.userId, task.id, processed.ext);
    const uploaded = await storage.uploadFile({
      body: processed.body,
      key: outputKey,
      bucket,
      contentType: processed.contentType,
    });
    if (!uploaded.success) {
      return fail(uploaded.error || 'result upload failed', 'postprocess');
    }

    const nextOptions: typeof options = {
      ...options,
      ...(options.recolor
        ? {
            recolor: {
              ...options.recolor,
              calibrated:
                'calibrated' in processed && processed.calibrated === true,
            },
          }
        : {}),
      outputKey,
      outputFormat: processed.ext,
      width: processed.width,
      height: processed.height,
    };
    // provider result urls are not kept or returned
    const saved = await updateAITaskById(task.id, {
      status: AITaskStatus.SUCCESS,
      options: JSON.stringify(nextOptions),
      taskInfo: JSON.stringify({ status: 'COMPLETED' }),
      taskResult: null,
      durationMs: Date.now() - new Date(task.createdAt).getTime(),
      resolution: `${processed.width}x${processed.height}`,
      apiCostActual: state.costUsd !== null || task.apiCostActual,
      // Only explicit provider amounts count as actual costs.
      apiCostMicros:
        state.costUsd === null
          ? task.apiCostMicros
          : usdToMicros(state.costUsd),
    });

    return reconcileApparelTask(saved, transport);
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : 'post-processing failed',
      'postprocess'
    );
  }
}
