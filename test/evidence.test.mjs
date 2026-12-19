import { test } from 'node:test';
import assert from 'node:assert/strict';
import { audit, recordedRun } from '../scripts/evidence.mjs';

test('overnight evidence distinguishes executed tests from rejected guest requests', () => {
  const report = audit(recordedRun());
  assert.equal(report.jobs, 29445);
  assert.equal(report.held, 7);
  assert.equal(report.guestRuns, 0);
});
test('resumes, missing events, failed jobs and truncated shifts fail the log check', () => {
  const events = recordedRun();
  const first = events.find((e) => e.kind === 'progress');
  for (const kind of ['resumed', 'completed']) {
    const altered = events.slice();
    altered[first.id - 1] = { ...first, kind };
    assert.throws(() => audit(altered));
  }
  assert.throws(() => audit(events.slice(1)));
  assert.throws(() => audit(events.slice(0, -1)));
  first.data.failed = 1;
  assert.throws(() => audit(events));
});
