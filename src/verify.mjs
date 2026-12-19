import { parse } from 'acorn';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { runSuite } from './suite.mjs';
import { validateRules } from './box-office.mjs';
import { unseen as challenges } from './personas.mjs';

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

function parseProposal(text) {
  const proposal = JSON.parse(
    text
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, ''),
  );
  return proposal;
}

// A revision has authority only over fields whose own retests failed.
export function scopedRevision(original, revision, rows) {
  const first = parseProposal(original);
  const second = parseProposal(revision);
  const fields = { race: 'inventory', outage: 'recovery', price: 'discount', retry: 'guard' };
  for (const row of rows) {
    if (row.ok) continue;
    const key = fields[row.family];
    first[key] = second[key];
  }
  return JSON.stringify(first);
}

export function compose(source, text) {
  const { guard, ...rules } = parseProposal(text);
  validateRules(rules);
  const replacement = JSON.stringify({
    inventory: rules.inventory,
    recovery: rules.recovery,
    discount: rules.discount,
  });
  const patched = constrainedFix(source, guard);
  return patched.replace(/^window\.checkoutRules = .+;/, 'window.checkoutRules = ' + replacement + ';');
}

export async function trial(ledger, root, live, script, revised = false) {
  let candidate;
  const proposal = ledger.get(revised ? 'agent:reviewer' : 'agent:engineer');
  if (live) {
    if (proposal?.status !== 'completed')
      return { status: 'held', reason: proposal?.reason ?? 'No patch' };
    try {
      const rows = revised && ledger.get('tool:trial').after?.rows;
      const text = rows
        ? scopedRevision(ledger.get('agent:engineer').text, proposal.text, rows)
        : proposal.text;
      candidate = compose(script, text);
    } catch {
      return { status: 'held', reason: 'Edit outside allowed shape' };
    }
  } else candidate = readFileSync('fixture/reference.js', 'utf8');
  writeFileSync(join(root, 'candidate.js'), candidate);
  const digest = createHash('sha256').update(candidate).digest('hex');
  const phase = revised ? 'revised' : 'after';
  const after = await runSuite(ledger, root, phase, candidate);
  return {
    status: after.counts.failed ? 'rejected' : 'passed',
    digest,
    phase,
    source: live ? 'Tirion' : 'offline reference',
    after,
  };
}

export async function verify(ledger, root, live, script) {
  const first = ledger.get('tool:trial');
  let current = first;
  if (live && ledger.get('agent:reviewer')?.status === 'completed') {
    const revision = await trial(ledger, root, live, script, true);
    if (revision.digest) current = revision;
    else ledger.event('revision.held', { reason: revision.reason });
  }
  if (current.status !== 'passed') return current;
  const candidate = readFileSync(join(root, 'candidate.js'), 'utf8');
  if (createHash('sha256').update(candidate).digest('hex') !== current.digest)
    throw Error('Candidate changed');
  const unseen = await runSuite(ledger, root, 'unseen', candidate, challenges());
  const verified = ledger.get('tool:scout').counts.failed > 0 && !unseen.counts.failed;
  return { ...current, status: verified ? 'verified' : 'rejected', unseen };
}
