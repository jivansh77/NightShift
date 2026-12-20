import { parse } from 'acorn';
import { createHash } from 'node:crypto';
import { probe } from './connect.mjs';
const fingerprint = (value) => createHash('sha256').update(value).digest('hex');
function calls(node, object, name) {
  const member = node?.callee;
  return (
    node?.type === 'CallExpression' &&
    !node.optional &&
    member?.type === 'MemberExpression' &&
    !member.computed &&
    member.object.type === 'Identifier' &&
    member.object.name === object &&
    member.property.name === name
  );
}
function declaration(node) {
  if (node.type !== 'VariableDeclaration' || node.declarations.length !== 1) return;
  const { init, id } = node.declarations[0];
  if (id.type !== 'Identifier' || !calls(init, 'JSON', 'parse') || init.arguments.length !== 1) return;
  const arg = init.arguments[0];
  if (
    arg.type !== 'LogicalExpression' ||
    !['||', '??'].includes(arg.operator) ||
    arg.right.value !== '[]' ||
    !calls(arg.left, 'localStorage', 'getItem')
  )
    return;
  const key = arg.left.arguments[0]?.value;
  if (typeof key === 'string' && /^[a-zA-Z0-9_.-]{1,70}$/.test(key)) return { name: id.name, key };
}
function matchesAppend(body, index, list) {
  const first = body[index].expression;
  const second = body[index + 1]?.expression;
  if (
    !calls(first, list.name, 'push') ||
    first.arguments.length !== 1 ||
    !calls(second, 'localStorage', 'setItem')
  )
    return false;
  const [key, value] = second.arguments;
  return (
    key?.value === list.key &&
    calls(value, 'JSON', 'stringify') &&
    value.arguments.length === 1 &&
    value.arguments[0].name === list.name
  );
}
export function propose(source) {
  const program = parse(source, { ecmaVersion: 2024, sourceType: 'module' });
  const lists = program.body.map(declaration).filter(Boolean);
  if (lists.length !== 1) throw Error('Expected one supported list');
  const [list] = lists;
  const edits = [];
  for (const node of program.body) {
    const expression = node.expression;
    if (
      expression?.type !== 'AssignmentExpression' ||
      !['onsubmit', 'onclick'].includes(expression.left.property?.name)
    )
      continue;
    const body = expression.right.body?.body;
    if (!Array.isArray(body)) continue;
    body.forEach((statement, index) => {
      if (matchesAppend(body, index, list)) edits.push(statement.start);
    });
  }
  if (edits.length !== 1) throw Error('Expected a single append followed by a save');
  const [start] = edits;
  const indent = source.slice(source.lastIndexOf('\n', start - 1) + 1, start).match(/^\s*/)[0];
  const line =
    list.name +
    '.splice(0, ' +
    list.name +
    '.length, ...JSON.parse(localStorage.getItem(' +
    JSON.stringify(list.key) +
    ') || "[]"));';
  const candidate = source.slice(0, start) + line + '\n' + indent + source.slice(start);
  parse(candidate, { ecmaVersion: 2024, sourceType: 'module' });
  return { candidate, line };
}
async function playback(browser, html, script, mobile, observe) {
  const url = 'https://field.test/';
  const result = await probe(browser, {
    url,
    expect: 'Both tasks survive two tabs',
    authorized: true,
    settle: 80,
    viewport: mobile ? { width: 390, height: 640 } : { width: 800, height: 500 },
    observe,
    async mount(context) {
      await context.routeWebSocket('**/*', (ws) => ws.close());
      await context.route('**/*', (route) => {
        const address = route.request().url();
        if (address === url)
          return route.fulfill({
            contentType: 'text/html',
            body: html,
            headers: {
              'content-security-policy':
                "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'",
            },
          });
        if (address === url + 'app.js')
          return route.fulfill({ contentType: 'application/javascript', body: script });
        return route.abort();
      });
    },
  });
  return result.rows.map((row) => ({
    refresh: row.refresh,
    ok: row.ok,
    actual: row.actual.length,
    missing: row.missing.length,
  }));
}
export async function repair(browser, html, source, progress = () => {}) {
  if (
    typeof source !== 'string' ||
    typeof html !== 'string' ||
    source.length > 100000 ||
    html.length > 150000
  )
    throw Error('Only small static pages are supported');
  const snapshots = {};
  const capture = (phase) => async (page, step) => {
    if (step.action === 'Reopen' && !snapshots[phase]) {
      snapshots[phase] = (await page.screenshot({ type: 'jpeg', quality: 70 })).toString('base64');
    }
  };
  progress('Reproducing the loss in a clean copy');
  const before = await playback(browser, html, source, false, capture('before'));
  if (before[0].missing !== 1 || before[1].missing !== 1 || !before[2].ok)
    throw Error('The failure does not match a stale list');
  const { candidate, line } = propose(source);
  progress('Replaying the proposed edit on desktop');
  const after = await playback(browser, html, candidate, false, capture('after'));
  progress('Repeating all three checks on a phone');
  const phone = await playback(browser, html, candidate, true);
  if ([...after, ...phone].some((r) => !r.ok)) throw Error('Candidate failed replay');
  return {
    candidate,
    snapshots,
    summary: {
      before,
      after,
      phone,
      line,
      original: fingerprint(source),
      digest: fingerprint(candidate),
    },
  };
}
