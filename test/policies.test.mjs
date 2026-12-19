import { office, policies, validateRules } from '../src/box-office.mjs';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compose, scopedRevision } from '../src/verify.mjs';
import { variation } from '../src/campaign.mjs';
import { judge } from '../src/cases.mjs';

const source = readFileSync('fixture/book.js', 'utf8');
const rules = policies(source);
const reference = readFileSync('fixture/reference.js', 'utf8');
const fixed = policies(reference);
const buyerA = { id: 'A', quantity: 1, initial: null, attempt: 1 };
const buyerB = { ...buyerA, id: 'B' };

test('only exact policy choices and a parsed guard can reach the candidate', () => {
  const guard = 'const prior=orders.find(o=>o.id===id); if(prior) return prior;';
  assert.equal(compose(source, JSON.stringify({ ...fixed, guard })), reference);
  for (const bad of [
    {},
    { ...fixed, extra: 1 },
    { ...rules, inventory: 'invalid' },
    { ...rules, discount: ['cached'] },
  ]) {
    assert.throws(() => validateRules(bad));
    assert.throws(() => compose(source, JSON.stringify({ ...bad, guard })));
  }
  assert.throws(() => policies('window.checkoutRules = alert(1);'));
});

test('both buyers reach the same inventory snapshot', async () => {
  for (const [policy, seats, count] of [
    [rules, 1, 2],
    [fixed, 1, 1],
    [fixed, 2, 2],
  ]) {
    const { submit, orders } = office(policy, { family: 'race', seats });
    const results = await Promise.all([submit(buyerA), submit(buyerB)]);
    assert.equal(results.filter((r) => r.state === 'confirmed').length, count);
    assert.equal(orders.length, count);
  }
});

test('lost responses keep a stable id across retries', async () => {
  for (const [policy, count] of [
    [rules, 2],
    [fixed, 1],
  ]) {
    const { submit, orders } = office(policy, { family: 'outage' });
    await submit(buyerA);
    await submit({ ...buyerA, attempt: 2 });
    assert.equal(orders.length, count);
  }
});

test('change quantity across group threshold, control without a promotion', async () => {
  for (const [policy, total] of [
    [rules, 54],
    [fixed, 48],
  ]) {
    const { submit } = office(policy, { family: 'price' });
    const group = await submit({ ...buyerA, quantity: 3, initial: 2 });
    assert.equal(group.order.total, total);
    const full = await submit({ ...buyerB, quantity: 4 });
    assert.equal(full.order.total, 72);
  }
});

test('correct revenue cannot hide a phantom receipt from the losing buyer', () => {
  const receipts = ['A', 'B'].map((id) => ({ id, state: 'confirmed', confirmation: 'Confirmed · $18' }));
  const trace = { orders: [{ id: 'A', quantity: 1, total: 18 }], receipts };
  assert.equal(judge({ family: 'race', seats: 1, qty: 1 }, trace).status, 'receipt');
});

test('extended shift cycles through each family and varies fault conditions', () => {
  const cases = Array.from({ length: 256 }, (_, i) => variation(i));
  for (const name of ['retry', 'race', 'outage', 'price']) {
    assert.equal(cases.filter((p) => (p.family ?? 'retry') === name).length, 64);
  }
  assert.ok(cases.some((p) => p.drops === 3 && p.loss === 'after'));
  assert.ok(cases.some((p) => p.seats === 8));
});
test('reviewer cannot regress a field that passed its original browser retests', () => {
  const original = { ...rules, recovery: 'intent', guard: 'original' };
  const attempt = { ...fixed, recovery: 'attempt', guard: 'replacement' };
  const rows = [
    { family: 'race', ok: false },
    { family: 'price', ok: false },
    { family: 'outage', ok: true },
    { family: 'retry', ok: true },
  ];
  const result = scopedRevision(JSON.stringify(original), JSON.stringify(attempt), rows);
  assert.deepEqual(JSON.parse(result), { ...fixed, guard: 'original' });
});
