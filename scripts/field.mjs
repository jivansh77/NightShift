import { writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { launch } from '../src/browser.mjs';
import { cinemaAdapter, todoAdapter, upstream, revision } from '../field/adapters.mjs';
import { investigate } from '../field/investigate.mjs';

mkdirSync('runs', { recursive: true });
const root = mkdtempSync('runs/tabs-');
const adapters = { cinema: cinemaAdapter(), todos: todoAdapter(upstream()) };
const browser = await launch();
try {
  const started = new Date().toISOString();
  const result = await investigate(browser, adapters, process.argv.includes('--live'), root);
  const data =
    JSON.stringify({ revision, started, browser: browser.version(), ...result }, null, 2) + '\n';
  writeFileSync(root + '/field.json', data);
  writeFileSync('runs/field.json', data);
  console.log('Control selection', result.decision.source, result.decision.first);
} finally {
  await browser.close();
}
