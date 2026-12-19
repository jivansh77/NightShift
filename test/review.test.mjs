import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reviewLoop } from '../lab/review.mjs';
const failure = { status: 'failed', issues: ['Use braces'] };
async function simulate(gates, valid = true) {
  const calls = [];
  const result = await reviewLoop({
    candidate: 'patch',
    verify: async (code) => {
      calls.push('verify ' + code);
      return valid || code === 'patch';
    },
    send: async (code, parent) => {
      calls.push('push ' + code);
      return { sha: parent ? 'two' : 'one', url: 'review' };
    },
    gate: async (sha) => {
      calls.push('gate ' + sha);
      return gates.shift();
    },
    revise: async (_, issues) => {
      assert.deepEqual(issues, failure.issues);
      return 'revision';
    },
  });
  return { result, calls };
}
test('negative Sonar feedback leads to a reverified revision and separate gate', async () => {
  const { result, calls } = await simulate([failure, { status: 'passed' }]);
  assert.equal(result.status, 'ready');
  assert.deepEqual(calls, [
    'verify patch',
    'push patch',
    'gate one',
    'verify revision',
    'push revision',
    'gate two',
  ]);
});
test('no publication of rejected revisions or automatic retries after unknown results', async () => {
  for (const sequence of [[failure, failure], [{ status: 'blocked' }], [failure]]) {
    const { result, calls } = await simulate([...sequence], sequence.length === 2);
    assert.equal(result.status, 'held');
    assert.equal(calls.filter((x) => x.startsWith('push')).length, sequence.length);
  }
});
