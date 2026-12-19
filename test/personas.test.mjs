import test from 'node:test';
import assert from 'node:assert/strict';
import { matrix, assess } from '../src/personas.mjs';

function judge(id, ids, confirmation = 'Order Confirmed: 1 ticket for $18') {
  const scenario = matrix().find((p) => p.id === id + '-desktop');
  return assess(scenario, {
    steps: [{ confirmation }],
    orders: ids.map((id) => ({ id, quantity: 1, total: 18 })),
  });
}

test('intent separates duplicate and genuine second purchase', () => {
  assert.equal(judge('max', ['first', 'first']).status, 'duplicate');
  assert.equal(judge('bea', ['first', 'second']).status, 'pass');
  assert.equal(judge('bea', ['first']).status, 'missing');
  assert.equal(judge('sam', ['first', 'first']).status, 'corrupt');
  assert.equal(judge('ada', ['first'], '').status, 'receipt');
});
