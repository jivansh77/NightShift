import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { constrainedFix } from '../src/verify.mjs';
import { journey } from '../src/campaign.mjs';

const script = readFileSync('fixture/book.js', 'utf8');
const guard = 'const prior=orders.find(o=>o.id===id);if(prior){return prior;}';
test('only a restricted guard can reach the fixture', () => {
  assert.match(constrainedFix(script, guard), /order.id === id/);
  for (const text of [
    guard + 'fetch("x");',
    guard.replace('o.id', 'o.total'),
    guard.replace('return prior', 'return 0'),
    guard.replace('orders.find', 'orders.filter'),
  ]) {
    assert.throws(() => constrainedFix(script, text));
  }
});
test('campaign varies journeys, including deliberate purchases and repeat clicks', () => {
  const batch = Array.from({ length: 512 }, (_, i) => journey(i));
  assert.equal(new Set(batch.map((x) => JSON.stringify(x))).size, 512);
  assert.ok(batch.some((p) => p.expectedIds.length === 2 && p.actions.includes('double')));
});

import { decode } from '../src/director.mjs';
test('AI cannot set the expected outcome or issue arbitrary actions', () => {
  const input = {
    name: 'Jo',
    qty: 1,
    story: 'Lost the receipt.',
    mobile: true,
    actions: ['buy', 'twin', 'retry'],
    expectedIds: ['first', 'second'],
  };
  assert.deepEqual(decode(JSON.stringify(input)).expectedIds, ['first']);
  input.actions = ['buy', 'navigate', 'buy'];
  assert.throws(() => decode(JSON.stringify(input)));
});
