const allowed = {
  inventory: ['snapshot', 'commit'],
  recovery: ['attempt', 'intent'],
  discount: ['cached', 'current'],
};

export function validateRules(obj) {
  if (
    !obj ||
    Object.keys(obj).length !== 3 ||
    Object.entries(allowed).some(([key, values]) => !values.includes(obj[key]))
  ) {
    throw Error('Unsupported checkout rules');
  }
  return obj;
}

export function policies(source) {
  const line = source.split('\n', 1)[0].match(/^window\.checkoutRules = (.+);$/);
  if (!line) throw Error('Missing checkout rules');
  return validateRules(JSON.parse(line[1]));
}

// One shared barrier per pair of customers. Fail the experiment if one never arrives.
function rendezvous() {
  let pair;
  return async () => {
    if (pair) {
      pair.resolve();
      return;
    }
    pair = Promise.withResolvers();
    const timer = setTimeout(() => pair.reject(Error('Missing second buyer')), 6000);
    try {
      await pair.promise;
    } finally {
      clearTimeout(timer);
    }
  };
}

export function office(rules, scenario) {
  const orders = [];
  let remaining = scenario.seats ?? Infinity;
  const meet = rendezvous();

  async function submit({ id, quantity, initial, attempt }) {
    if (!id || !Number.isInteger(quantity) || quantity < 1 || quantity > 4 || !attempt) {
      throw Error('Invalid booking');
    }
    const key = rules.recovery === 'intent' ? id : `${id}:${attempt}`;
    const existing = orders.find((o) => o.key === key);
    if (existing) return { state: 'confirmed', order: existing };

    const snapshot = remaining;
    if (scenario.family === 'race') await meet();
    // No yield between the final capacity check and write in this single-process fixture.
    const available = rules.inventory === 'commit' ? remaining : snapshot;
    if (available < quantity) return { state: 'sold-out' };
    remaining -= quantity;

    const eligibility = rules.discount === 'current' ? quantity : initial;
    const discount = scenario.family === 'price' && initial !== null && eligibility >= 3 ? 6 : 0;
    const order = { id, quantity, total: 18 * quantity - discount, key };
    orders.push(order);
    return { state: 'confirmed', order };
  }
  return { orders, submit };
}
