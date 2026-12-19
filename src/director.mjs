import { consult } from './tirion.mjs';
import { join } from 'node:path';

const purchases = new Set(['buy', 'double', 'retry']);
const actions = new Set([...purchases, 'reload', 'twin', 'again']);

export function decode(text) {
  const data = JSON.parse(
    text
      .trim()
      .replace(/^```json\s*/, '')
      .replace(/\s*```$/, ''),
  );
  if (
    typeof data.name !== 'string' ||
    data.name.length > 30 ||
    typeof data.story !== 'string' ||
    data.story.length > 240
  )
    throw Error('Invalid persona');
  if (!Number.isInteger(data.qty) || data.qty < 1 || data.qty > 4 || typeof data.mobile !== 'boolean')
    throw Error('Invalid ticket or device');
  const steps = data.actions;
  if (
    !Array.isArray(steps) ||
    steps.length < 3 ||
    steps.length > 10 ||
    !steps.every((a) => actions.has(a)) ||
    !purchases.has(steps.at(-1)) ||
    steps.filter((a) => purchases.has(a)).length < 2
  )
    throw Error('Invalid actions');
  let id = 'first';
  const expected = new Set();
  for (const step of steps) {
    if (step === 'again') {
      if (id === 'second' || !expected.size) throw Error('Unexpected new booking');
      id = 'second';
    } else if (purchases.has(step)) expected.add(id);
  }
  return {
    name: data.name,
    story: data.story,
    qty: data.qty,
    mobile: data.mobile,
    actions: steps,
    id: 'guest',
    expectedIds: [...expected],
  };
}

export async function direct(ledger, root, index, stats) {
  const prompt = `Design a new fictional movie booking QA journey, variation ${index}. Prior checks: ${stats.jobs} completed, ${stats.failed} failed. Challenge the purchase intent logic with a plausible obstacle. Return only JSON fields name (short fictional name), story (one sentence), qty (integer 1-4), mobile (boolean), actions (3 to 10 strings). Allowed: buy, double, retry, twin (copy tab), reload, again (new deliberate booking, only once after a buy). Include at least two purchase actions, end with buy, retry or double. No markdown or tools.`;
  return ledger.once(
    'guest:' + index,
    async () => {
      const answer = await consult(prompt, join(root, 'guest-' + index));
      if (answer.status !== 'completed') return answer;
      const { session, micros } = answer;
      try {
        return { status: 'completed', session, micros, scenario: decode(answer.text) };
      } catch {
        return { status: 'held', session, micros, reason: 'Invalid journey' };
      }
    },
    { paid: true },
  );
}
