import { getStaleApparelTasks, findAITaskById } from '@/shared/models/ai_task';
import { reconcileApparelTask } from './apparel-reconcile';
import { AITaskStatus } from '@/extensions/ai';
export async function cleanupApparelTasks() {
  const tasks = await getStaleApparelTasks(10);
  let processed = 0,
    errors = 0;
  const deadline = Date.now() + 240_000;
  for (const candidate of tasks) {
    if (Date.now() >= deadline) break;
    try {
      const task = await findAITaskById(candidate.id);
      if (
        !task ||
        [AITaskStatus.SUCCESS, AITaskStatus.FAILED].includes(
          task.status as AITaskStatus
        )
      )
        continue;
      const response = await reconcileApparelTask(task);
      if ((await response.json()).code === 0) processed++;
      else errors++;
    } catch {
      errors++;
    }
  }
  return { processed, errors };
}
