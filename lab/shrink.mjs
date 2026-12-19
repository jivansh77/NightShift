export async function shrink(actions, reproduces) {
  if (!Array.isArray(actions) || !actions.length || actions.length > 10)
    throw Error('Expected 1–10 steps');
  if (!(await reproduces(actions))) throw Error('Original actions must reproduce the issue');
  const probes = [];
  const seen = new Set();
  for (let size = 1; size < actions.length; size++) {
    for (let mask = 1; mask < 2 ** actions.length; mask++) {
      const subset = actions.filter((_, i) => mask & (1 << i));
      const key = JSON.stringify(subset);
      if (subset.length !== size || seen.has(key)) continue;
      seen.add(key);
      const failing = await reproduces(subset);
      probes.push({ actions: subset, failing });
      if (failing) return { actions: subset, probes };
    }
  }
  return { actions, probes };
}

export function sameIntent(actions, expected) {
  const bought = new Set();
  let intent = 'first';
  for (const action of actions) {
    if (action === 'again') {
      if (!bought.size || intent === 'second') return false;
      intent = 'second';
    }
    if (['buy', 'double', 'retry'].includes(action)) {
      if (action === 'retry' && !bought.has(intent)) return false;
      bought.add(intent);
    }
  }
  return bought.size === expected.length && expected.every((id) => bought.has(id));
}
