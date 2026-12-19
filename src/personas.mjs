import { cases, judge } from './cases.mjs';
export const personas = [
  {
    id: 'ada',
    name: 'Ada',
    story: 'Books once and waits for confirmation.',
    actions: ['buy'],
    expectedIds: ['first'],
  },
  {
    id: 'max',
    name: 'Max',
    story: 'Double-clicks when the button looks slow.',
    actions: ['double'],
    expectedIds: ['first'],
  },
  {
    id: 'nia',
    name: 'Nia',
    story: 'Reloads after losing the receipt and retries.',
    actions: ['buy', 'reload', 'retry'],
    expectedIds: ['first'],
  },
  {
    id: 'leo',
    name: 'Leo',
    story: 'Reopens the same booking in another tab.',
    actions: ['buy', 'twin', 'retry'],
    expectedIds: ['first'],
  },
  {
    id: 'bea',
    name: 'Bea',
    story: 'Deliberately books again for a friend.',
    actions: ['buy', 'again', 'buy'],
    expectedIds: ['first', 'second'],
  },
  {
    id: 'kim',
    name: 'Kim',
    story: 'Goes back to a completed checkout and retries.',
    actions: ['buy', 'again', 'back', 'retry'],
    expectedIds: ['first'],
  },
  {
    id: 'sam',
    name: 'Sam',
    story: 'Books separately for two groups, then retries the second.',
    actions: ['buy', 'again', 'buy', 'reload', 'retry'],
    expectedIds: ['first', 'second'],
  },
];

export function matrix() {
  const scenarios = [];
  for (const p of [...personas, ...cases]) {
    for (const mobile of [false, true]) {
      scenarios.push({
        ...p,
        family: p.family ?? 'retry',
        qty: p.qty ?? (mobile ? 2 : 1),
        mobile: mobile,
        id: p.id + '-' + (mobile ? 'phone' : 'desktop'),
        profile: p.id,
      });
    }
  }
  return scenarios;
}

export function assess(scenario, trace) {
  if (scenario.family && scenario.family !== 'retry') return judge(scenario, trace);
  const { orders, steps } = trace;
  const expectedTotal = scenario.expectedIds.length * 18 * scenario.qty;
  const actualTotal = orders.reduce((sum, o) => sum + o.total, 0);
  const expected = scenario.expectedIds.length;
  const actual = orders.length;
  const each = scenario.qty * 18;
  let status = 'pass';
  if (actual > expected) status = 'duplicate';
  else if (actual < expected) status = 'missing';
  else if (
    orders.some(
      (o, i) => o.id !== scenario.expectedIds[i] || o.quantity !== scenario.qty || o.total !== each,
    )
  )
    status = 'corrupt';
  else if (
    steps.at(-1)?.confirmation !==
    `Order Confirmed: ${scenario.qty} ticket${scenario.qty === 1 ? '' : 's'} for $${each}`
  )
    status = 'receipt';
  return {
    expected,
    actual,
    expectedTotal,
    actualTotal,
    extraDollars: actualTotal - expectedTotal,
    ok: status === 'pass',
    status,
  };
}

export function unseen() {
  return matrix()
    .filter((p) => !p.mobile)
    .map((p) => {
      const stress = { ...p, id: p.profile + '-stress' };
      switch (p.family) {
        case 'race':
          return { ...stress, qty: 2, seats: p.seats === 1 ? 3 : 4 };
        case 'outage':
          return { ...stress, drops: 2, qty: 4 };
        case 'price':
          return { ...stress, initial: p.initial === 3 ? 4 : 1, qty: p.qty === 2 ? 1 : 4 };
        default:
          return { ...stress, qty: 4, actions: [...p.actions, 'twin', 'reload', 'retry'] };
      }
    });
}
