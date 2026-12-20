import { QueueClient } from '@vercel/queue';
import { tick } from '../server/schedule.mjs';
import { investigate } from '../server/agents.mjs';
const queue = new QueueClient();
export default queue.handleNodeCallback(async (job) => tick(job, investigate), {
  retry: (_, meta) => (meta.deliveryCount > 4 ? { acknowledge: true } : { afterSeconds: 40 }),
});
