import { parse } from 'acorn';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { runSuite } from './suite.mjs';
import { matrix } from './personas.mjs';

function identifier(node, allowed) {
  return node?.type === 'Identifier' && allowed.includes(node.name);
}

// Accept only a single field lookup and early return. Reconstruct approved syntax
// from the tree so no model-provided text ever runs directly.
export function constrainedFix(source, answer) {
  const code = answer
    .trim()
    .replace(/^```(?:js|javascript)?\s*/, '')
    .replace(/\s*```$/, '');
  const { body } = parse(code, { ecmaVersion: 2022, allowReturnOutsideFunction: true });
  const [decl, cond] = body;
  const binding = decl?.declarations?.[0];
  const call = binding?.init;
  const arrow = call?.arguments?.[0];
  const test = arrow?.body;
  const ret = cond?.consequent;
  const returns = ret?.type === 'BlockStatement' ? ret.body : [ret];
  if (
    body.length !== 2 ||
    decl.kind !== 'const' ||
    decl.declarations.length !== 1 ||
    binding.id.type !== 'Identifier' ||
    call?.type !== 'CallExpression' ||
    call.arguments.length !== 1 ||
    !identifier(call.callee.object, ['orders']) ||
    !identifier(call.callee.property, ['find']) ||
    call.callee.computed ||
    arrow.type !== 'ArrowFunctionExpression' ||
    arrow.async ||
    arrow.params.length !== 1 ||
    arrow.params[0].type !== 'Identifier' ||
    test.type !== 'BinaryExpression' ||
    test.operator !== '===' ||
    cond.type !== 'IfStatement' ||
    cond.alternate ||
    !identifier(cond.test, [binding.id.name]) ||
    returns.length !== 1 ||
    returns[0]?.type !== 'ReturnStatement' ||
    !identifier(returns[0].argument, [binding.id.name])
  )
    throw Error('Unsupported edit shape');
  let { left, right } = test;
  if (right.type === 'MemberExpression') [left, right] = [right, left];
  if (
    left.type !== 'MemberExpression' ||
    left.computed ||
    !identifier(left.object, [arrow.params[0].name]) ||
    !identifier(left.property, ['id', 'quantity']) ||
    !identifier(right, ['id', 'quantity'])
  )
    throw Error('Invalid match expression');
  const insertion =
    'const existing = orders.find(order => order.' +
    left.property.name +
    ' === ' +
    right.name +
    ');\n    if (existing) return existing;\n    ';
  if (!source.includes('const order =')) throw Error('Missing insertion point');
  return source.replace('const order =', insertion + 'const order =');
}

export async function verify(ledger, root, live, script) {
  let candidate;
  const proposal = ledger.get('agent:engineer');
  if (live) {
    if (proposal?.status !== 'completed')
      return { status: 'held', reason: proposal?.reason ?? 'No patch' };
    try {
      candidate = constrainedFix(script, proposal.text);
    } catch {
      return { status: 'held', reason: 'Edit outside allowed shape' };
    }
  } else candidate = readFileSync('fixture/reference.js', 'utf8');
  writeFileSync(join(root, 'candidate.js'), candidate);
  const digest = createHash('sha256').update(candidate).digest('hex');
  const extra = matrix()
    .filter((p) => !p.mobile)
    .map((p) => ({
      ...p,
      id: p.profile + '-stress',
      qty: 4,
      actions: [...p.actions, 'twin', 'reload', 'retry'],
    }));
  const after = await runSuite(ledger, root, 'after', candidate);
  const unseen = await runSuite(ledger, root, 'unseen', candidate, extra);
  const verified =
    ledger.get('tool:scout').counts.failed > 0 && !after.counts.failed && !unseen.counts.failed;
  return {
    status: verified ? 'verified' : 'rejected',
    digest,
    source: live ? 'Tirion' : 'offline reference',
    after,
    unseen,
  };
}
