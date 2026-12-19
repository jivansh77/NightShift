export const cases = [
  {
    id: 'duel',
    name: 'Ivy & Ali',
    story: 'Two strangers each try to book the last seat at the same time.',
    family: 'race',
    qty: 1,
    seats: 1,
  },
  {
    id: 'pair',
    name: 'Jo & Kai',
    story: 'Two seats remain. Both buyers should get a ticket.',
    family: 'race',
    qty: 1,
    seats: 2,
  },
  {
    id: 'david',
    name: 'David',
    story: 'The order saves but the receipt never arrives. David retries.',
    family: 'outage',
    drops: 1,
    qty: 1,
    loss: 'after',
  },
  {
    id: 'cam',
    name: 'Cam',
    story: 'The connection drops before the order saves. Cam retries.',
    family: 'outage',
    drops: 1,
    qty: 1,
    loss: 'before',
  },
  {
    id: 'eve',
    name: 'Eve',
    story: 'Adds a third ticket after applying GROUP. The total should drop by $6 from full price.',
    family: 'price',
    promo: true,
    initial: 2,
    qty: 3,
  },
  {
    id: 'frank',
    name: 'Frank',
    story: 'Removes a ticket and falls below the three-ticket minimum for GROUP.',
    family: 'price',
    promo: true,
    initial: 3,
    qty: 2,
  },
  {
    id: 'grace',
    name: 'Grace',
    story: 'Applies GROUP at exactly three tickets and qualifies for $6 off.',
    family: 'price',
    promo: true,
    initial: 3,
    qty: 3,
  },
  {
    id: 'heidi',
    name: 'Heidi',
    story: 'Books four tickets without a code. Full price should apply.',
    family: 'price',
    promo: false,
    initial: 2,
    qty: 4,
  },
];

function correctReceipt(id, receipts, orders) {
  const receipt = receipts.find((r) => r.id === id);
  const order = orders.find((o) => o.id === id);
  if (!order) return receipt?.state === 'sold-out' && receipt.confirmation === 'Sold out';
  return receipt?.state === 'confirmed' && receipt.confirmation === 'Confirmed · $' + order.total;
}

export function judge(scenario, trace) {
  const { family, qty, seats, promo } = scenario;
  const { orders, receipts } = trace;
  const ids = family === 'race' ? ['A', 'B'] : ['A'];
  const expected = family === 'race' ? Math.min(2, Math.floor(seats / qty)) : 1;
  const actual = orders.length;
  const each = qty * 18 - (family === 'price' && promo && qty >= 3 ? 6 : 0);
  const expectedTotal = expected * each;
  const actualTotal = orders.reduce((sum, o) => sum + o.total, 0);
  let status = 'pass';
  if (actual > expected) status = family === 'race' ? 'oversold' : 'duplicate';
  else if (actual < expected) status = 'missing';
  else if (
    new Set(orders.map((o) => o.id)).size !== actual ||
    orders.some((o) => !ids.includes(o.id) || o.quantity !== qty)
  )
    status = 'corrupt';
  else if (orders.some((o) => o.total !== each)) status = 'wrong-price';
  else if (receipts.length !== ids.length || !ids.every((id) => correctReceipt(id, receipts, orders)))
    status = 'receipt';
  return {
    expected,
    actual,
    expectedTotal,
    actualTotal,
    extraDollars: actualTotal - expectedTotal,
    status,
    ok: status === 'pass',
  };
}
