import { office } from './office.mjs';
export async function simulate(rules, scenario) {
  const { submit, orders } = office(rules, scenario);
  const events = [];
  const buy = (id, attempt = 1) =>
    submit({ id, quantity: scenario.qty, initial: scenario.initial ?? null, attempt });
  const describe = (id, res) =>
    events.push('Buyer ' + id + ' · ' + (res.order ? 'Confirmed $' + res.order.total : 'Sold out'));
  if (scenario.family === 'race') {
    const buyers = ['A', 'B'];
    const results = await Promise.all(buyers.map((id) => buy(id)));
    results.forEach((res, i) => describe(buyers[i], res));
  } else if (scenario.family === 'outage') {
    if (scenario.loss === 'after') await buy('A');
    events.push('Disconnected · ' + orders.length + ' saved');
    describe('A', await buy('A', 2));
  } else if (scenario.family === 'price') {
    events.push('GROUP · ' + scenario.initial + ' → ' + scenario.qty + ' tickets');
    describe('A', await buy('A'));
  } else throw Error('Unknown experiment');
  return { orders, events };
}
