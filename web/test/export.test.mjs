import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from '../server/runner.mjs';
import { regressionCases } from '../server/regression.mjs';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createServer } from 'node:http';
import { demoHtml } from '../server/fixtures.mjs';
import { fileURLToPath } from 'node:url';

const viewport = { width: 390, height: 640 };
const settings = { kind: 'duplicate', viewport, selectors: {}, demo: false };
const retry = ['buy', 'reload', 'retry'];
const lost = { ok: false, expected: ['A', 'B'], actual: ['B'] };

test('keep required writes and use only observed staging visits, even if given a replay callback', async () => {
  const result = { ok: false, status: 'duplicate' };
  const entries = [{ plan: retry, result }];
  const options = { ...settings, entries, replay: () => assert.fail('extra write') };
  const [original] = await regressionCases(options);
  assert.deepEqual(original.steps, ['Buy', 'Reload', 'Retry']);
  entries.push({ plan: ['buy'], result });
  const shorter = await regressionCases(options);
  assert.equal(shorter.length, 1);
  assert.equal(shorter[0].original, 3);
  assert.deepEqual(shorter[0].steps, ['Buy']);
  assert.equal(shorter[0].confirmed, false);
  const list = { ...options, kind: 'list', entries: [{ plan: 'A', result: lost }] };
  const [only] = await regressionCases(list);
  assert.equal(only.steps.length, 5);
  list.entries.push({ plan: null, result: { ...lost, actual: ['A'] } });
  assert.equal((await regressionCases(list)).length, 2);
});

test('a retry already failing on reload drops the last click without another write', async () => {
  const result = { status: 'duplicate', steps: [1, 2, 3].map((records) => ({ records })) };
  const entries = [{ plan: retry, result }];
  const [item] = await regressionCases({ ...settings, entries });
  assert.deepEqual(item.steps, ['Buy', 'Reload']);
});

test('do not export passes, inconclusive observations or a sample failure that disappeared', async () => {
  const entries = [
    { plan: retry, result: { ok: true } },
    { plan: ['buy'], result: { status: 'inconclusive' } },
  ];
  assert.deepEqual(await regressionCases({ ...settings, entries }), []);
  const transient = [{ plan: ['double'], result: { ok: false, status: 'duplicate' } }];
  assert.deepEqual(
    await regressionCases({
      ...settings,
      demo: true,
      entries: transient,
      replay: async () => ({ status: 'pass' }),
    }),
    [],
  );
});

test('staging selectors stay quoted data and secrets are excluded', async () => {
  const entries = [{ plan: retry, result: { status: 'duplicate' } }];
  const selectors = { button: 'css=button[title="\x60${example}"]\n//', storage: 'orders' };
  const [item] = await regressionCases({ ...settings, selectors, entries, secret: 'not-for-ci' });
  assert.ok(item.spec.includes(JSON.stringify(selectors)));
  assert.doesNotMatch(item.spec, /not-for-ci/);
  assert.match(item.spec, /GHOST_ALLOW_WRITES/);
  assert.match(item.spec, /GHOST_URL/);
});

async function sample(kind, expect) {
  const events = [];
  await run(
    { demo: true, kind, expect, mobile: true, plans: [0, 1, 2], exportTests: true },
    (event) => events.push(event),
    AbortSignal.timeout(45000),
  );
  return events.find((e) => e.type === 'regressions').cases;
}

const web = fileURLToPath(new URL('..', import.meta.url));
async function runSpec(folder, item, fixed, target) {
  const file = join(folder, item.filename);
  writeFileSync(file, item.spec);
  const env = { ...process.env, GHOST_FIXED: fixed ? '1' : '0' };
  if (target) {
    env.GHOST_URL = target;
    env.GHOST_ALLOW_WRITES = '1';
  }
  const result = await promisify(execFile)(
    process.execPath,
    [
      resolve(web, 'node_modules/@playwright/test/cli.js'),
      'test',
      item.filename,
      '--reporter=line',
    ],
    { cwd: folder, env, timeout: 30000, encoding: 'utf8' },
  ).catch((error) => {
    if (fixed || error.code !== 1) throw error;
    return error;
  });
  return result.stdout;
}

function project() {
  const folder = mkdtempSync(join(web, 'playwright-export-'));
  writeFileSync(
    join(folder, 'playwright.config.mjs'),
    `export default {
    use: { launchOptions: { executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' } }
  };`,
  );
  return folder;
}

test('a staging export exercises the actual app and custom storage key across a fix', async () => {
  const folder = project();
  let source = demoHtml('duplicate').replaceAll('orders', 'purchases');
  const server = createServer((req, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.end(source);
  });
  try {
    await new Promise((done) => server.listen(0, '127.0.0.1', done));
    const target = 'http://127.0.0.1:' + server.address().port + '/checkout';
    const entries = [{ plan: retry, result: { status: 'duplicate' } }];
    const [item] = await regressionCases({
      ...settings,
      entries,
      selectors: {
        button: 'css=main button',
        storage: 'purchases',
      },
    });
    assert.match(await runSpec(folder, item, false, target), /One purchase/);
    source = source.replace('purchases.push', 'if (!purchases.length) purchases.push');
    assert.match(await runSpec(folder, item, true, target), /1 passed/);
  } finally {
    server.close();
    rmSync(folder, { recursive: true, force: true });
  }
});

test('downloaded specs catch sample failures and the same two-tab file passes after repair', async () => {
  const folder = project();
  try {
    const list = await sample('list', 'Both notes should survive two tabs');
    assert.equal(list.length, 1);
    assert.equal(list[0].steps.length, 4);
    assert.equal(list[0].original, 5);
    assert.equal(list[0].confirmed, true);
    assert.match(await runSpec(folder, list[0], false), /should appear exactly once/);
    assert.match(await runSpec(folder, list[0], true), /1 passed/);
    const order = await sample('duplicate', 'Only one order on retry');
    assert.deepEqual(
      order.map((c) => c.steps),
      [['Double-click'], ['Buy', 'Retry']],
    );
    for (const item of order) assert.match(await runSpec(folder, item, false), /One purchase/);
    const pages = await sample('explore', 'Explore pages and layout');
    assert.equal(pages.length, 3);
    assert.match(await runSpec(folder, pages[0], false), /Horizontal overflow in pixels/);
    assert.match(await runSpec(folder, pages[1], false), /HTTP 404/);
    assert.match(await runSpec(folder, pages[2], false), /Horizontal overflow in pixels/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
