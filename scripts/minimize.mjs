import { parseArgs } from 'node:util';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { runPath } from '../src/boundary.mjs';
import { assess } from '../src/personas.mjs';
import { launch, replay } from '../src/browser.mjs';
import { shrink, sameIntent } from '../lab/shrink.mjs';
const {
  values: { id, guest, from },
} = parseArgs({
  options: { id: { type: 'string' }, guest: { type: 'string', default: '0' }, from: { type: 'string' } },
});
const root = runPath(id);
mkdirSync(root, { recursive: true, mode: 0o700 });
const events = readFileSync(from ? runPath(from) + '/events.jsonl' : 'evidence/guests.jsonl', 'utf8')
  .trim()
  .split('\n')
  .map((line) => JSON.parse(line));
const cases = events.flatMap(({ kind, data }) => {
  if (kind === 'guest.result' && data.before?.status === 'duplicate') return [data.scenario];
  if (kind === 'replay' && data.file === 'fixture/book.js' && data.status === 'duplicate')
    return [data.scenario];
  return [];
});
const scenario = cases[Number(guest)];
if (!scenario) throw Error('No duplicate in selected guest trace');
const browser = await launch();
const source = readFileSync('fixture/book.js', 'utf8');
try {
  const reproduces = async (actions) => {
    if (!sameIntent(actions, scenario.expectedIds)) return false;
    const trace = await replay(browser, { ...scenario, actions }, source);
    return assess(scenario, trace).status === 'duplicate';
  };
  const result = await shrink(scenario.actions, reproduces);
  if (!(await reproduces(result.actions))) throw Error('Could not confirm shortest trace');
  const reduced = { ...scenario, actions: result.actions, story: result.actions.join(' → ') };
  writeFileSync(root + '/minimal.json', JSON.stringify({ scenario, ...result }, null, 2));
  writeFileSync(
    root + '/regression.test.mjs',
    `import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {launch,replay} from '../../src/browser.mjs';
import {assess} from '../../src/personas.mjs';

test('One order per purchase intent',async()=>{
 const scenario=${JSON.stringify(reduced)};
 const browser=await launch();
 try{
  const source=readFileSync(process.env.CHECKOUT || 'fixture/book.js','utf8');
  const trace=await replay(browser,scenario,source);
  assert.equal(assess(scenario,trace).status,'pass',JSON.stringify(trace));
 }finally{await browser.close()}
});
`,
  );
  console.log(scenario.actions, '→', result.actions, root + '/regression.test.mjs');
} finally {
  await browser.close();
}
