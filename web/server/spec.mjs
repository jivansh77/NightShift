// Keep executable statements fixed. Only JSON literals enter the generated module.
const orders = String.raw`
async function count(page) {
  if (controls.items) return page.locator(controls.items).count();
  return page.evaluate(key => {
    const saved = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(saved)) throw Error('Expected an order array');
    return saved.length;
  }, controls.storage || 'orders');
}

async function verify(context, url) {
  const page = await context.newPage();
  await open(page, url);
  const button = controls.button
    ? page.locator(controls.button)
    : page.getByRole('button', { name: /^(book|reserve|place order|confirm booking|buy)( tickets?)?$/i });
  const submit = button.filter({ visible: true });
  await expect(submit).toBeVisible();
  const before = await count(page);
  for (const action of plan) {
    if (action === 'reload') await page.reload();
    else if (action === 'double') await submit.dblclick();
    else await submit.click();
    await page.waitForTimeout(settle);
  }
  expect(await count(page) - before, 'One purchase should add exactly one order').toBe(1);
}
`;

const notes = String.raw`
async function tab(context, url) {
  const page = await context.newPage();
  await open(page, url);
  await expect(field(page)).toBeVisible();
  await page.waitForTimeout(settle);
  return page;
}
function field(page) {
  const input = controls.input ? page.locator(controls.input) : page.getByRole('textbox');
  return input.filter({ visible: true });
}
async function save(page, label) {
  const input = field(page);
  const button = controls.button
    ? page.locator(controls.button)
    : page.getByRole('button', { name: /^(add|save|create)( (task|todo|item|note))?$/i });
  await input.fill('');
  await input.pressSequentially(label);
  if (!controls.button && await button.count() === 0) await input.press('Enter');
  else await button.filter({ visible: true }).click();
  await page.getByText(label, { exact: false }).first().waitFor();
  await page.waitForTimeout(settle);
}

async function verify(context, url) {
  const prefix = 'Ghost ' + randomUUID().slice(0, 8);
  const labels = [prefix + ' A', prefix + ' B'];
  const a = await tab(context, url);
  const b = await tab(context, url);
  await save(a, labels[0]);
  if (plan) await (plan === 'A' ? a : b).reload();
  await save(b, labels[1]);
  await Promise.all([a.close(), b.close()]);
  const reopened = await tab(context, url);
  const rows = await reopened.locator(controls.items || 'body').allInnerTexts();
  for (const label of labels) {
    const matches = rows.reduce((sum, row) => sum + row.split(label).length - 1, 0);
    expect.soft(matches, label + ' should appear exactly once after reopening').toBe(1);
  }
}
`;

const layout = String.raw`
async function verify(context, url) {
  const page = await context.newPage();
  await open(page, url);
  await page.waitForTimeout(280);
  if (checks.includes('text')) expect((await page.locator('body').innerText()).trim()).not.toBe('');
  if (checks.includes('heading')) {
    expect(await page.locator('h1,[role="heading"]').count()).toBeGreaterThan(0);
  }
  if (checks.includes('width')) {
    const overflow = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, 'Horizontal overflow in pixels').toBeLessThanOrEqual(4);
  }
}
`;

function setup(kind, item, sample) {
  if (sample) {
    // The example is fulfilled entirely in memory, including the repaired list.
    const url = 'https://example.test' + (item.path ?? '/' + kind);
    const { repaired, ...original } = sample;
    return `const target = new URL(${JSON.stringify(url)});
const example = ${JSON.stringify(original)};
${repaired ? "if (process.env.GHOST_FIXED === '1') example.body = " + JSON.stringify(repaired) + ';\n' : ''}
async function mount(context) {
  await context.route('**/*', route => route.request().url() === target.href
    ? route.fulfill(example)
    : route.abort());
}`;
  }
  const writes = kind !== 'explore';
  return `if (!process.env.GHOST_URL) throw Error('Set GHOST_URL to the full staging page URL');
const target = new URL(process.env.GHOST_URL);
const local = ['localhost', '127.0.0.1', '[::1]'].includes(target.hostname);
if (!(target.protocol === 'https:' || (local && target.protocol === 'http:')) ||
    target.username || target.password || target.search || target.hash) {
  throw Error('Use staging HTTPS or local HTTP without credentials, query or fragment');
}
${item.path ? 'target.pathname = ' + JSON.stringify(item.path) + ';\n' : ''}${writes ? "if (process.env.GHOST_ALLOW_WRITES !== '1') throw Error('Set GHOST_ALLOW_WRITES=1 only on disposable staging data');\n" : ''}
async function mount(context) {
  await context.route('**/*', async route => {
    const request = route.request();
    const dest = new URL(request.url());
    if (dest.origin !== target.origin || dest.username || dest.password ||
        !${writes ? "['GET', 'HEAD', 'POST']" : "['GET', 'HEAD']"}.includes(request.method())) return route.abort();
    const response = await route.fetch({ maxRedirects: 0 });
    if (response.status() >= 300 && response.status() < 400) return route.abort();
    await route.fulfill({ response });
  });
}`;
}

const titles = {
  list: 'Both entries survive two tabs',
  duplicate: 'A purchase saves one order',
  explore: 'The page loads and passes the recorded layout checks',
};

export function playwrightSpec({ kind, item, sample, selectors, filename }) {
  const notesImport = kind === 'list' ? "import { randomUUID } from 'node:crypto';\n" : '';
  const config =
    kind === 'explore'
      ? 'const checks = ' + JSON.stringify(item.checks) + ';'
      : 'const controls = ' +
        JSON.stringify(selectors) +
        ';\nconst plan = ' +
        JSON.stringify(item.plan) +
        ';\nconst settle = ' +
        (sample ? 180 : 850) +
        ';';
  const prefix = sample || kind === 'explore' ? '' : 'GHOST_ALLOW_WRITES=1 ';
  const command = 'npx playwright test ' + filename;
  const instructions = sample
    ? '// Embedded sample. The original is expected to fail.\n// ' +
      command +
      (sample.repaired ? '\n// GHOST_FIXED=1 ' + command + '  # verified change, should pass' : '')
    : '// Use disposable staging data. Set GHOST_URL to the full page you tested.\n// ' +
      prefix +
      command;
  return `// Ghost User • npm install -D @playwright/test && npx playwright install chromium
${instructions}
import { test, expect } from '@playwright/test';
${notesImport}
const viewport = ${JSON.stringify(item.viewport)};
${config}
${setup(kind, item, sample)}

async function open(page, url) {
  const response = await page.goto(url.href, { waitUntil: '${kind === 'explore' ? 'domcontentloaded' : 'load'}' });
  expect(response?.ok(), 'Page should load. HTTP ' + response?.status()).toBe(true);
  expect(new URL(page.url()).origin).toBe(url.origin);
}
${{ list: notes, duplicate: orders, explore: layout }[kind]}
test('${titles[kind]}', async ({ browser }) => {
  const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
  try {
    context.setDefaultTimeout(6500);
    await context.routeWebSocket('**/*', ws => ws.close());
    context.on('page', page => page.on('popup', popup => popup.close().catch(() => {})));
    await mount(context);
    await verify(context, target);
  } finally {
    await context.close();
  }
});
`;
}
