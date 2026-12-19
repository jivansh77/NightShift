import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankImpact } from '../lab/impact.mjs';
test('rank by measured absolute discrepancy per attempt, separating over and under', () => {
  const rows = [
    { id: 'a', ok: false, extraDollars: -6 },
    { id: 'b', ok: false, extraDollars: 9 },
    { id: 'b', ok: true, extraDollars: 0 },
  ];
  const [a, b] = rankImpact(rows);
  assert.equal(a.id, 'a');
  assert.equal(a.under, 6);
  assert.equal(a.over, 0);
  assert.equal(b.meanAbsolute, 4.5);
  assert.equal(b.trials, 2);
  assert.equal(b.failed, 1);
});
