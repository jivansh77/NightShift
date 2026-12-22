import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';

export function audit(events) {
  assert.equal(events[0]?.kind, 'opened');
  assert.equal(events[0].data.live, true);
  assert.equal(events.at(-1).kind, 'completed');
  let lastTimestamp = 0;
  for (const [i, event] of events.entries()) {
    assert.equal(event.id, i + 1, 'Event sequence broken');
    const time = Date.parse(event.at);
    assert.ok(time >= lastTimestamp, 'Invalid timestamp or event order');
    assert.notEqual(event.kind, 'resumed', 'Run was restarted');
    lastTimestamp = time;
  }
  const survey = events.filter((e) => e.kind === 'started' && e.data.key === 'tool:survey');
  assert.equal(survey.length, 1, 'Expected one survey');
  const start = survey[0];
  const finish = events.find(
    (e) => e.kind === 'finished' && e.data.key === 'tool:survey' && e.data.status === 'completed',
  );
  assert.ok(finish, 'Survey incomplete');
  const before = events.slice(0, start.id - 1);
  assert.ok(
    before.some(
      (e) => e.kind === 'finished' && e.data.key === 'tool:verify' && e.data.status === 'verified',
    ),
    'Missing successful verification',
  );
  const progress = events.filter((e) => e.kind === 'progress');
  const { jobs, elapsedMs } = checkProgress(progress, start, finish);
  const guests = events.filter((e) => e.kind === 'guest.result');
  return {
    jobs,
    elapsedMs,
    heartbeats: progress.length,
    guestRuns: guests.filter((e) => e.data.status === 'completed').length,
    held: guests.filter((e) => e.data.status === 'held').length,
  };
}

function checkProgress(progress, start, finish) {
  let last = Date.parse(start.at),
    elapsedMs = 0,
    jobs = 0;
  for (const event of progress) {
    assert.ok(event.id > start.id && event.id < finish.id, 'Progress outside survey');
    const now = Date.parse(event.at);
    assert.ok(now - last <= 120000, 'Gap over two minutes');
    const data = event.data;
    assert.ok(Number.isInteger(data.jobs) && data.jobs > jobs, 'Job counter stalled');
    assert.ok(Number.isFinite(data.elapsedMs) && data.elapsedMs > elapsedMs, 'Clock stalled');
    assert.equal(data.failed, 0, 'Failed browser journey');
    last = now;
    jobs = data.jobs;
    elapsedMs = data.elapsedMs;
  }
  assert.ok(Date.parse(finish.at) - last <= 120000, 'Missing final progress');
  const duration = last - Date.parse(start.at);
  assert.ok(duration >= 21600000 && elapsedMs >= 21600000, 'Less than six hours');
  assert.ok(Math.abs(duration - elapsedMs) < 5000, 'Clock disagreement');
  return { jobs, elapsedMs };
}

export function recordedRun() {
  return readFileSync(new URL('../evidence/overnight.jsonl', import.meta.url), 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
}
if (import.meta.main) {
  const submitted = readFileSync(new URL('../runs/overnight.jsonl', import.meta.url));
  const archived = readFileSync(new URL('../evidence/overnight.jsonl', import.meta.url));
  assert.ok(submitted.equals(archived), 'Submission log differs from the reviewed archive');
  console.log(audit(recordedRun()));
}
