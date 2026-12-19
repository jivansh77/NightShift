import { unfence } from './boundary.mjs';
import { consult } from './tirion.mjs';
import { join } from 'node:path';

const purchases = new Set(['buy', 'double', 'retry']);
const actions = new Set([...purchases, 'reload', 'twin', 'again']);

export function decode(text) {
  return validated(JSON.parse(unfence(text)));
}

function validated(data) {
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

const buyers = ['Ria', 'Luis', 'Mina', 'Jay', 'Alba', 'Zoya', 'Theo', 'Lou'];
const focus = ['twin', 'double', 'again', 'reload', 'retry', 'twin', 'again'];
const labels = {
  buy: 'Book',
  double: 'Double-click',
  reload: 'Reload',
  twin: 'Copy tab',
  retry: 'Retry',
  again: 'Start a new booking',
};

export function guestPrompt(index, stats) {
  const previous =
    stats.guests?.flatMap((g) => (g.scenario ? [g.scenario.actions.join(' ')] : [])) ?? [];
  return `Generate a single line of lowercase commands for a ticket booking browser. ${stats.jobs} previous tests, ${stats.failed} failures. Design a different ordering of actions to test retries.
Vocabulary: buy, double (double click), reload, twin (duplicate tab), retry, again (new purchase).
Output ONLY 3 to 10 space-separated words from this vocabulary. Start with buy or double. End with buy, double or retry. Use again at most once. Try to include ${focus[index % focus.length]}. No punctuation or explanations.
Example format: buy reload twin retry
Avoid repeating: ${previous.join(' / ') || 'buy buy buy'}`;
}

export function parsePlan(text, index) {
  if (typeof text !== 'string' || text.length > 200) throw Error('Invalid length');
  const steps = unfence(text).split(/\s+/);
  if (steps[0] !== 'buy' && steps[0] !== 'double') throw Error('Invalid start');
  if (!purchases.has(steps.at(-1))) throw Error('End with buy, double or retry');
  return validated({
    name: buyers[index % buyers.length],
    story: steps.map((step) => labels[step]).join(' → '),
    qty: 1 + (index % 4),
    mobile: index % 2 === 1,
    actions: steps,
  });
}

async function requestPlan(ask, prompt, dir, index) {
  const answer = await ask(prompt, dir);
  if (answer.status !== 'completed') return answer;
  const { session, micros = 0 } = answer;
  try {
    return { status: 'completed', session, micros, scenario: parsePlan(answer.text, index) };
  } catch (error) {
    return { status: 'held', session, micros, reason: error.message, invalid: true };
  }
}

export async function direct(ledger, root, index, stats, ask = consult) {
  const prompt = guestPrompt(index, stats);
  const key = 'guest:' + index;
  const dir = join(root, 'guest-' + index);
  const first = await ledger.once(key, () => requestPlan(ask, prompt, dir, index), { paid: true });
  // An invalid response is a known outcome. Never reissue an uncertain call.
  if (!first.invalid) return first;
  const feedback =
    prompt +
    '\nPrevious answer rejected. ' +
    first.reason +
    '. Use only the six allowed words. Finish with a purchase.';
  const revised = await ledger.once(
    key + ':revision',
    () => requestPlan(ask, feedback, dir + '-revision', index),
    { paid: true },
  );
  return { ...revised, revisionOf: first.session, firstError: first.reason };
}
