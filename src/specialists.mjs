import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { consult } from './tirion.mjs';

export function specialists(ledger, root, live) {
  return {
    analyst: async () => {
      const rows = ledger.get('tool:scout').rows;
      const pair = ['max-desktop', 'bea-desktop', 'nia-desktop', 'leo-desktop'].map((id) =>
        rows.find((row) => row.id === id),
      );
      if (!live) {
        return {
          status: 'offline',
          text: pair
            .map((p) => p.name + ' wanted ' + p.expected + ' order(s) and got ' + p.actual + '.')
            .join(' '),
        };
      }
      const prompt =
        'Explain the behavioral difference between accidental retries and deliberate purchases using these local traces. Give a brief explanation of what happened in 40 words. This uses localStorage, no backend. Reference the intent IDs. No markdown. Button debouncing alone fails after reload. No real charges. ' +
        JSON.stringify(pair);
      return consult(prompt, join(root, 'analyst'));
    },
    engineer: async () => {
      const analyst = ledger.get('agent:analyst');
      if (!live || analyst.status !== 'completed') {
        return { status: 'held', reason: 'No live diagnosis' };
      }
      const source = readFileSync(new URL('../fixture/book.js', import.meta.url), 'utf8');
      const prompt = `This is a text-only JavaScript question. Do not use an editor or tools. Given this diagnosis, identify a storage check for a replayed intent: ${analyst.text}
${source}
Return ONLY two raw JS statements to insert immediately after const orders: one const declaration with orders.find using an arrow and strict equality on the correct property, then a simple if returning the matching object. Match by purchase intent, never by quantity. No comments, other statements or markdown.`;
      return consult(prompt, join(root, 'engineer'));
    },
  };
}
