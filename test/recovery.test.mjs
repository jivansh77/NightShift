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
      timeout: 180000,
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
    const result = spawnSync(process.execPath, ['src/shift.mjs', '--id', id], { timeout: 180000 });
    assert.strictEqual(result.status, 0, result.stderr.toString());

    const eventsPath = path.join(runsDir, 'events.jsonl');
    assert.ok(existsSync(eventsPath), 'events.jsonl not found');

    const events = readFileSync(eventsPath, 'utf8')
      .split('\n')
      .filter((line) => line.trim())
      .map((line) => JSON.parse(line));

    for (const key of [
      'tool:scout',
      'agent:analyst',
      'agent:engineer',
      'tool:trial',
      'agent:reviewer',
      'tool:verify',
      'tool:quality',
      'tool:publish',
    ]) {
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

    assert.equal(report.scan.counts.total, 30);
    for (const [profile, failure] of Object.entries({
      duel: 'oversold',
      pair: 'pass',
      david: 'duplicate',
      cam: 'pass',
      eve: 'wrong-price',
      frank: 'wrong-price',
      grace: 'pass',
      heidi: 'pass',
    })) {
      for (const row of report.scan.rows.filter((r) => r.profile === profile))
        assert.equal(row.status, failure, row.id);
    }
    assert.equal(report.scan.rows.find((r) => r.id === 'david-desktop').steps[0].orders, 1);
    assert.equal(report.scan.rows.find((r) => r.id === 'cam-desktop').steps[0].orders, 0);
    assert.equal(report.verification.status, 'verified');
    assert.equal(report.gate.status, 'blocked');
    assert.equal(report.verification.unseen.counts.passed, 15);
    assert.ok(
      report.scan.rows.some((row) => row.status === 'duplicate'),
      'Missing status missed in findings',
    );
  });
});
