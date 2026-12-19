import { parseArgs } from 'node:util';
import { writeFileSync, mkdirSync } from 'node:fs';
import { launch } from '../src/browser.mjs';
import { probe } from '../lab/connect.mjs';
import { runPath } from '../src/boundary.mjs';
const options = Object.fromEntries(
  ['id', 'url', 'expect', 'input', 'button', 'items', 'storage', 'settle'].map((key) => [
    key,
    { type: 'string' },
  ]),
);
const { values } = parseArgs({ options: { ...options, authorized: { type: 'boolean' } } });
const dir = runPath(values.id);
mkdirSync(dir, { mode: 0o700, recursive: true });
const browser = await launch();
try {
  const result = await probe(browser, { ...values, settle: Number(values.settle ?? 700) });
  writeFileSync(dir + '/probe.json', JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
} finally {
  await browser.close();
}
