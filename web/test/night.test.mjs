import { test } from 'node:test';
import assert from 'node:assert/strict';
import { investigate } from '../server/agents.mjs';
import { chooseLinks } from '../server/roam.mjs';
import { run } from '../server/runner.mjs';
import { tick } from '../server/schedule.mjs';
import { propose } from '../server/fix.mjs';
import { demoHtml } from '../server/fixtures.mjs';
import { workflowFile } from '../../scripts/workflow-file.mjs';
import { execFileSync } from 'node:child_process';

const options = { demo: true, kind: 'explore', expect: 'Explore', plans: [0, 1, 2] };
test('discovery stays on visible same-origin destinations without action URLs', () => {
  const start = new URL('https://app.test/');
  const paths = [
    'https://app.test.evil.example/foo',
    'https://other.test/',
    '/',
    '/checkout',
    '/delete/item',
    '/pricing',
    '/pricing',
    '/about?details=1',
    '/contact',
    '/help',
    '/another',
  ];
  const selected = chooseLinks(
    paths.map((path) => ({ href: new URL(path, start).href, label: 'Learn' })),
    start,
  );
  assert.deepEqual(
    selected.map((url) => url.pathname),
    ['/pricing', '/contact', '/help'],
  );
});
test('Omega replays a discovered broken link and a phone overflow, then prioritizes a retest', async () => {
  const call = async (prompt) => (prompt.startsWith('Choose') ? '2' : 'Check the viewport.');
  const first = await investigate(options, [], run, call);
  assert.deepEqual(
    first.tests.map((row) => row.findings),
    [0, 1, 1],
  );
  assert.equal(first.planner.source, 'Gemini');
  const second = await investigate(options, [first], run, call);
  assert.deepEqual(
    second.tests.map((row) => row.visitor),
    ['Follow visible links', 'Narrow screen'],
  );
  assert.equal(second.device, 'Phone');
});
test('a delayed duplicate delivery or stop request does not repeat browser actions', async () => {
  let state = {
    status: 'queued',
    started: new Date().toISOString(),
    rounds: [],
    interval: 3600,
    total: 7,
  };
  const job = { id: 'a'.repeat(64), options, round: 0 };
  let jobs = 0;
  const store = {
    async read() {
      return { state: structuredClone(state), etag: 'v1' };
    },
    async save(id, value) {
      state = structuredClone(value);
      return { etag: 'v2' };
    },
    async queue(id, next, data, delay) {
      assert.equal(next, 1);
      assert.ok(delay > 3590 && delay <= 3600);
    },
  };
  const work = async () => {
    jobs++;
    return { tests: [] };
  };
  await tick(job, work, store);
  await tick(job, work, store);
  state.status = 'stopped';
  await tick({ ...job, round: 1 }, work, store);
  assert.equal(jobs, 1);
});
test('ambiguous or unrelated source is never patched', () => {
  const source = demoHtml('list').split('<script>')[1].split('</script>')[0];
  assert.ok(propose(source).line.includes('notes.splice'));
  assert.throws(() => propose(source.replace("setItem('notes'", "setItem('other'")));
  assert.throws(() => propose('const x = 2;'));
});
test('the repair proves the stale-tab control and all six replay outcomes before reporting', async () => {
  const events = [];
  await run(
    { demo: true, kind: 'list', expect: 'both tasks survive two tabs', plans: [0, 1, 2], repair: true },
    (e) => events.push(e),
    AbortSignal.timeout(45000),
  );
  const { summary, snapshots } = events.find((e) => e.type === 'repair');
  assert.deepEqual(
    summary.before.map((row) => row.actual),
    [1, 1, 2],
  );
  assert.ok([...summary.after, ...summary.phone].every((row) => row.ok));
  assert.ok(snapshots.before && snapshots.after);
});
test('the downloadable workflow contains a syntactically complete standalone worker', () => {
  const source = workflowFile().split("<<'GHOST_SCRIPT'\n")[1].split('\n          GHOST_SCRIPT')[0];
  assert.doesNotMatch(source, /from ['"]\.\.?\//);
  execFileSync(process.execPath, ['--input-type=module', '--check'], { input: source });
});
