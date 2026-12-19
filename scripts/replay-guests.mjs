import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { parsePlan } from '../src/director.mjs';
import { assess } from '../src/personas.mjs';
import { launch, replay } from '../src/browser.mjs';

const lines = readFileSync(new URL('../evidence/guests.jsonl', import.meta.url), 'utf8')
  .trim()
  .split('\n');
const cases = lines
  .map((line) => JSON.parse(line))
  .filter((event) => event.kind === 'replay' && event.data.file === 'fixture/book.js');
assert.equal(cases.length, 7);
const browser = await launch();
try {
  for (const [index, { data }] of cases.entries()) {
    const input = data.scenario.actions.join(' ');
    const scenario = parsePlan(input, index);
    const results = [];
    for (const file of ['fixture/book.js', 'fixture/reference.js']) {
      const trace = await replay(browser, scenario, readFileSync(file, 'utf8'));
      results.push(assess(scenario, trace).status);
    }
    console.log(scenario.name, input, results.join(' → '));
    assert.deepEqual(results, ['duplicate', 'pass']);
  }
} finally {
  await browser.close();
}
