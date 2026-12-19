import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { simulate } from '../report/simulation.js';
import recordings from '../report/recordings.json' with { type: 'json' };
import { policies } from '../src/box-office.mjs';
test('the two recordings use the same booking rules as the playground', async () => {
  const live = policies(readFileSync('fixture/book.js', 'utf8'));
  assert.ok(
    ['original', 'repaired'].some(
      (name) => JSON.stringify(live) === JSON.stringify(recordings[name].rules),
    ),
  );
  for (const [name, count] of [
    ['original', 2],
    ['repaired', 1],
  ]) {
    const { rules, ledger } = recordings[name];
    const play = (opts) => simulate(rules, { qty: 1, ...opts });
    const race = await play({ family: 'race', seats: 1 });
    assert.equal(race.orders.length, count);
    assert.deepEqual(race.orders, ledger.at(-1).orders);
    assert.equal((await play({ family: 'race', seats: 2 })).orders.length, 2);
    assert.equal((await play({ family: 'outage', loss: 'after' })).orders.length, count);
    assert.equal((await play({ family: 'outage', loss: 'before' })).orders.length, 1);
    assert.equal(
      (await play({ family: 'price', qty: 3, initial: 2 })).orders[0].total,
      count === 2 ? 54 : 48,
    );
  }
});
