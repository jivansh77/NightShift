import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shrink, sameIntent } from '../lab/shrink.mjs';
test('find shortest subsequence even when greedy deletion would get stuck', async () => {
  const result = await shrink(['a', 'b', 'c'], async (s) => s.join('') === 'ab' || s.includes('c'));
  assert.deepEqual(result.actions, ['c']);
  await assert.rejects(shrink(['x'], async () => false));
  assert.equal(sameIntent(['double'], ['first', 'second']), false);
  assert.equal(sameIntent(['double', 'again', 'buy'], ['first', 'second']), true);
});
