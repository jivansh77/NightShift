import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { consult } from './tirion.mjs';

export function specialists(ledger, root, live) {
  async function propose(feedback, role) {
    const analyst = ledger.get('agent:analyst');
    if (!live || analyst.status !== 'completed') {
      return { status: 'held', reason: 'No live diagnosis' };
    }
    const source = readFileSync(new URL('../fixture/book.js', import.meta.url), 'utf8');
    const prompt = `Answer only with a single JSON object. Repair the local fixture given this diagnosis:
${analyst.text}
${source}
Return four top-level keys. For "inventory" choose "snapshot" (read before network wait) or "commit" (check as part of writing). For "recovery" choose "attempt" (new key on retry) or "intent" (stable per purchase). For "discount" choose "cached" (original basket) or "current" (final quantity). For "guard" give a string containing only TWO raw JS statements to insert immediately after const orders: one const declaration with orders.find using an arrow and strict equality on the correct property, then a simple if returning the matching object. Match purchase intent, never quantity. No comments, other keys, tools or markdown.`;

    return consult(prompt + feedback, join(root, role));
  }

  return {
    analyst: async () => {
      const rows = ledger.get('tool:scout').rows;
      const evidence = rows.filter((row) => !row.mobile);
      if (!live) {
        return {
          status: 'offline',
          text: evidence
            .filter((p) => !p.ok)
            .map(
              (p) =>
                p.name +
                ' · ' +
                p.status +
                ' · expected $' +
                p.expectedTotal +
                ', recorded $' +
                p.actualTotal +
                '.',
            )
            .join(' '),
        };
      }
      const prompt =
        `Diagnose these simulated cinema journeys in four short sentences. Explain each type of failure including the effect of changing quantity after GROUP ($6 off 3+ tickets). Compare retries against deliberate second purchases. The retry family uses localStorage. Other families use a shared in-memory reservation service with pre-write seat snapshots, per-attempt keys and cached eligibility. No real charges. No markdown. ` +
        JSON.stringify(evidence);
      return consult(prompt, join(root, 'analyst'));
    },
    engineer: () => propose('', 'engineer'),
    reviewer: async () => {
      const first = ledger.get('tool:trial');
      if (!live || first.status === 'passed' || ledger.get('agent:engineer')?.status !== 'completed')
        return { status: 'skipped' };
      const failures = first.after?.rows.filter((row) => !row.ok) ?? first.reason;
      const feedback = `
Review the failed proposal below. The following families failed: ${Array.isArray(failures) ? [...new Set(failures.map((p) => p.family))].join(', ') : failures}. For each failing family choose the OTHER policy value, the one used in the previous proposal already failed the browser test. Only fields for failing families will be used. Snapshot inventory goes stale when another buyer books while waiting. A commit check and write are indivisible. A per-attempt key loses track of a saved order on disconnect. Choose a key stable across all retries of one purchase. Cached offers ignore edits. Return the full corrected JSON. Previous proposal: ${ledger.get('agent:engineer').text}
Failed retests: ${JSON.stringify(failures)}`;
      return propose(feedback, 'reviewer');
    },
  };
}
