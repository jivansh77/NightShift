import { test } from 'node:test';
import assert from 'node:assert';
import { Ledger } from '../src/ledger.mjs';
import { join } from 'node:path';
import { mkdtempSync, rmSync } from 'node:fs';

import { tmpdir } from 'node:os';
const TEST_DIR = mkdtempSync(join(tmpdir(), 'ghost-user-'));

function cleanup() {
  try {
    rmSync(TEST_DIR, { recursive: true, force: true });
  } catch {}
}

test('ledger operations', async () => {
  cleanup();
  const ledger = new Ledger(TEST_DIR);

  ledger.set('a', 1);
  assert.strictEqual(ledger.get('a'), 1);

  ledger.event('test', { foo: 'bar' });
  const evs = ledger.events();
  assert.strictEqual(evs.length, 1);
  assert.strictEqual(evs[0].kind, 'test');

  ledger.close();
});

test('exclusive lock', () => {
  cleanup();
  const l1 = new Ledger(TEST_DIR);
  assert.throws(() => {
    new Ledger(TEST_DIR);
  });
  l1.close();
});

test('once paid logic', async () => {
  cleanup();
  const ledger = new Ledger(TEST_DIR);
  let callCount = 0;

  const result = await ledger.once(
    'task',
    async () => {
      callCount++;
      return 'done';
    },
    { paid: true },
  );

  assert.strictEqual(callCount, 1);
  assert.strictEqual(result, 'done');

  // Second call
  const result2 = await ledger.once(
    'task',
    async () => {
      callCount++;
      return 'done';
    },
    { paid: true },
  );

  assert.strictEqual(result2, 'done');
  assert.strictEqual(callCount, 1);

  ledger.close();
  cleanup();
});

test('uncertain external effects are held across restart', async () => {
  const l = new Ledger(TEST_DIR);
  await assert.rejects(
    l.once(
      'paid',
      async () => {
        throw Error('lost response');
      },
      { paid: true },
    ),
  );
  l.close();
  const reopened = new Ledger(TEST_DIR);
  const result = await reopened.once('paid', assert.fail, { paid: true });
  assert.equal(result.status, 'held');
  assert.deepEqual(reopened.get('paid'), result);
  reopened.close();
  cleanup();
});
