import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

test('recovery mechanism test', async (t) => {
  const id = randomUUID();
  const runsDir = path.join('runs', id);

  await t.test('run with pause and verify', async () => {
    const child = spawn(process.execPath, ['src/shift.mjs', '--id', id, '--pause-before', 'verify'], {
      timeout: 90000,
    });

    let stdoutData = '';
    let readyReceived = false;

    child.stdout.on('data', (chunk) => {
      stdoutData += chunk;
      if (!readyReceived && stdoutData.includes('READY')) {
        readyReceived = true;
        child.kill('SIGKILL');
      }
    });
    await new Promise((resolve, reject) => {
      child.on('close', resolve);
      child.on('error', reject);
    });
    assert.ok(readyReceived);
    assert.strictEqual(child.signalCode, 'SIGKILL');
  });

  await t.test('resume and verify results', async () => {
    // Spawn offline without pause
    const result = spawnSync(process.execPath, ['src/shift.mjs', '--id', id], { timeout: 90000 });
    assert.strictEqual(result.status, 0, result.stderr.toString());

    const eventsPath = path.join(runsDir, 'events.jsonl');
    assert.ok(existsSync(eventsPath), 'events.jsonl not found');

    const events = readFileSync(eventsPath, 'utf8')
      .split('\n')
      .filter((line) => line.trim())
      .map((line) => JSON.parse(line));

    for (const key of ['tool:scout', 'agent:analyst', 'agent:engineer', 'tool:verify', 'tool:publish']) {
      assert.equal(events.filter((e) => e.kind === 'started' && e.data.key === key).length, 1, key);
    }

    assert.ok(
      events.some((e) => e.kind === 'resumed'),
      'Missing resumed event',
    );
    assert.ok(
      events.some((e) => e.kind === 'completed'),
      'Missing completed event',
    );

    const reportPath = path.join(runsDir, 'report.json');
    assert.ok(existsSync(reportPath), 'report.json not found');
    const report = JSON.parse(readFileSync(reportPath, 'utf8'));

    assert.equal(report.scan.counts.total, 14);
    assert.equal(report.verification.status, 'verified');
    assert.equal(report.verification.unseen.counts.passed, 7);
    assert.ok(
      report.scan.rows.some((row) => row.status === 'duplicate'),
      'Missing status missed in findings',
    );
  });
});
