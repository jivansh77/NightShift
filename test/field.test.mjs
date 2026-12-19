import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { launch } from '../src/browser.mjs';
import { revision, cinemaAdapter } from '../field/adapters.mjs';
import { checkTabs } from '../field/two-tabs.mjs';

const recording = JSON.parse(readFileSync('evidence/field.json', 'utf8'));
test('two tabs preserve both booking IDs in each cinema control', async () => {
  const browser = await launch();
  try {
    for (const refresh of [null, 'A', 'B']) {
      const result = await checkTabs(browser, cinemaAdapter(), refresh);
      assert.equal(result.ok, true);
      assert.deepEqual(result.actual, ['A', 'B']);
      assert.equal(browser.contexts().length, 0);
    }
  } finally {
    await browser.close();
  }
});

test('the public report shows both controls and the failed write from the pinned upstream example', () => {
  const publicReport = JSON.parse(
    readFileSync('report/results.js', 'utf8').trim().slice('const recording = '.length, -1),
  );
  assert.equal(recording.revision, revision);
  assert.deepEqual(publicReport.field.traces, recording.traces);
  assert.equal(publicReport.field.traces.length, 6);
  assert.equal(publicReport.run.jobs, 29445);
  assert.equal(publicReport.run.held, 7);
  for (const refresh of [null, 'A', 'B']) {
    const trace = recording.traces.find((row) => row.app === 'todos' && row.refresh === refresh);
    assert.deepEqual(trace.steps[1].stored, ['Book venue']);
    assert.deepEqual(trace.steps.at(-1).stored, trace.actual);
    assert.equal(trace.ok, refresh === 'B');
    assert.deepEqual(trace.missing, trace.ok ? [] : ['Book venue']);
  }
});
