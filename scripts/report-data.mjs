import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { audit, recordedRun } from './evidence.mjs';

const events = recordedRun();
const summary = audit(events);
const { cases, run } = JSON.parse(readFileSync('evidence/cinema.json', 'utf8'));
assert.equal(run.jobs, summary.jobs);
assert.equal(run.elapsedMs, summary.elapsedMs);
for (const example of cases) {
  for (const [phase, row] of [
    ['before', example.original],
    ['after', example.repair],
  ]) {
    const entry = events.find((e) => e.kind === 'finished' && e.data.key === phase + ':' + row.id);
    assert.equal(row.status, entry.data.status);
  }
}
const { revision, started, browser, traces, decision } = JSON.parse(
  readFileSync('evidence/field.json', 'utf8'),
);
const report = {
  run: { ...run, ...summary, start: events[0].at, end: events.at(-1).at },
  cases,
  progress: events.filter((e) => e.kind === 'progress').map((e) => [e.at, e.data.jobs, e.data.failed]),
  field: { revision, started, browser, traces, first: decision.first, source: decision.source },
};
const data = JSON.stringify(report);
assert.doesNotMatch(data, /session|https?:|\/workspace|api.key|token|\bsecret\b|<script/i);
writeFileSync('report/results.js', 'const recording = ' + data + ';\n');
