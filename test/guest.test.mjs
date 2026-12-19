import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Ledger } from '../src/ledger.mjs';
import { parsePlan, direct } from '../src/director.mjs';
import { launch, replay } from '../src/browser.mjs';
import { assess } from '../src/personas.mjs';

test('browser commands cannot set an expected outcome or name arbitrary actions', () => {
  const guest = parsePlan('buy twin retry again buy', 1);
  assert.deepEqual(guest.expectedIds, ['first', 'second']);
  assert.equal(guest.qty, 2);
  assert.equal(guest.mobile, true);
  for (const input of [
    'buy reload double retry again',
    'buy choose seats retry',
    'buy navigate retry',
    'buy retry',
    'buy again buy again buy',
    'buy reload retry pass',
    'buy reload retry ' + ' '.repeat(200),
    'reload buy retry',
  ]) {
    assert.throws(() => parsePlan(input, 0));
  }
});

test('only invalid plans get one revision, and neither call repeats on restart', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ghost-guest-'));
  let ledger = new Ledger(dir);
  try {
    let calls = 0;
    const ask = async () => ({
      status: 'completed',
      text: ++calls === 1 ? 'buy reload double retry again' : 'buy reload double retry again buy',
      session: 's' + calls,
    });
    const guest = await direct(ledger, dir, 0, { jobs: 0, failed: 0 }, ask);
    assert.equal(guest.status, 'completed');
    assert.equal(guest.revisionOf, 's1');
    ledger.close();
    ledger = new Ledger(dir);
    assert.deepEqual(await direct(ledger, dir, 0, {}, ask), guest);
    assert.equal(calls, 2);
    const held = await direct(ledger, dir, 1, {}, async () => {
      calls++;
      return { status: 'held', reason: 'Timeout' };
    });
    assert.equal(held.status, 'held');
    assert.equal(calls, 3);
    const bad = await direct(ledger, dir, 2, {}, async () => {
      calls++;
      return { status: 'completed', text: 'bad' };
    });
    assert.equal(bad.status, 'held');
    assert.equal(calls, 5);
  } finally {
    ledger.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a new booking retains the group size across reload and copied tabs', async () => {
  const browser = await launch();
  try {
    const scenario = parsePlan('buy again reload twin retry', 3);
    const trace = await replay(browser, scenario, readFileSync('fixture/reference.js', 'utf8'));
    assert.equal(assess(scenario, trace).status, 'pass');
    assert.deepEqual(
      trace.orders.map((o) => o.quantity),
      [4, 4],
    );
  } finally {
    await browser.close();
  }
});
