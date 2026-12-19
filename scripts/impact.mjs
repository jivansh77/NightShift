import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { matrix, assess } from '../src/personas.mjs';
import { launch, replay } from '../src/browser.mjs';
import { rankImpact } from '../lab/impact.mjs';
const source = readFileSync('fixture/book.js', 'utf8');
const browser = await launch();
const rows = [];
try {
  for (let i = 0; i < 3; i++) {
    for (const scenario of matrix()) {
      const trace = await replay(browser, scenario, source);
      rows.push({ ...scenario, ...assess(scenario, trace) });
    }
    console.log(rows.length, 'independent browser runs');
  }
  const result = {
    digest: createHash('sha256').update(source).digest('hex'),
    runs: rows.length,
    ranking: rankImpact(rows),
  };
  writeFileSync('report/impact.js', 'export const impact = ' + JSON.stringify(result, null, 2) + ';\n');
  console.log(result.ranking[0], rows.filter((r) => !r.ok).length, 'failures');
} finally {
  await browser.close();
}
