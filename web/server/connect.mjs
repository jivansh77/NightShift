import { randomUUID } from 'node:crypto';
import { checkTabs } from './two-tabs.mjs';

export function classify(expectation = '') {
  const list =
    /\b(tasks?|todos?|items?|notes?|entries|writes?)\b/i.test(expectation) &&
    /\b(tabs?|survive|remain|saved|persist|lost|disappear)\b/i.test(expectation);
  const duplicate =
    /\b(orders?|bookings?|purchases?|charg(?:e|ed|es)|payments?)\b/i.test(expectation) &&
    /\b(once|one|twice|duplicates?|double|retry|single)\b/i.test(expectation);
  if (list === duplicate)
    throw Error('Use one supported rule: both tasks survive two tabs, or one booking per retry.');
  return list ? 'list' : 'duplicate';
}

export function target(url, authorized) {
  const dest = new URL(url);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(dest.hostname);
  if (
    !authorized ||
    dest.username ||
    dest.password ||
    !(dest.protocol === 'https:' || (local && dest.protocol === 'http:'))
  )
    throw Error(
      'Provide --authorized and an HTTPS staging or local development URL without credentials.',
    );
  return dest;
}
async function isolate(context, url) {
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort(),
  );
  await context.routeWebSocket('**/*', (ws) => ws.close());
  context.on('page', (page) => page.on('popup', (popup) => popup.close()));
}
async function unique(locator, description) {
  if ((await locator.count()) !== 1)
    throw Error('Expected one visible ' + description + '. Set the matching selector explicitly.');
  return locator;
}
async function inspect(page, kind, selectors) {
  const list = kind === 'list';
  const textbox = selectors.input ? page.locator(selectors.input) : page.getByRole('textbox');
  const pattern = list
    ? /^(add|save|create)( (task|todo|item|note))?$/i
    : /^(book|reserve|place order|confirm booking|buy)( tickets?)?$/i;
  const button = selectors.button
    ? page.locator(selectors.button)
    : page.getByRole('button', { name: pattern });
  const input = list ? await unique(textbox.filter({ visible: true }), 'text field') : null;
  const submit =
    list && !selectors.button && (await button.count()) === 0
      ? null
      : await unique(button.filter({ visible: true }), 'submit button');
  return { input, submit };
}
async function open(page, url, kind, opts) {
  const response = await page.goto(url.href);
  if (!response?.ok() || new URL(page.url()).origin !== url.origin) throw Error('Target did not load');
  const first = kind === 'list' ? opts.input : opts.button;
  const control = first ? page.locator(first) : page.getByRole(kind === 'list' ? 'textbox' : 'button');
  await control.first().waitFor({ state: 'visible' });
  return inspect(page, kind, opts);
}
function listAdapter(url, opts) {
  const prefix = 'Ghost ' + randomUUID().slice(0, 8);
  const expected = [prefix + ' A', prefix + ' B'];
  const read = async (page) => {
    const text = await page.locator(opts.items || 'body').allInnerTexts();
    return expected.flatMap((item) =>
      text.flatMap((row) => Array(row.split(item).length - 1).fill(item)),
    );
  };
  return {
    expected,
    mount: (context) => (opts.mount ?? isolate)(context, url),
    observe: opts.observe,
    viewport: opts.viewport,
    open: async (page) => {
      await open(page, url, 'list', opts);
      await page.waitForTimeout(opts.settle);
    },
    async submit(page, id) {
      const { input, submit } = await inspect(page, 'list', opts);
      const item = expected[id === 'A' ? 0 : 1];
      await input.fill('');
      await input.pressSequentially(item);
      if (submit) await submit.click();
      else await input.press('Enter');
      await page.getByText(item, { exact: false }).first().waitFor();
      await page.waitForTimeout(opts.settle);
    },
    read,
    stored: read,
  };
}

async function orders(page, opts) {
  if (opts.items) return page.locator(opts.items).count();
  return page.evaluate((key) => {
    const records = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(records)) throw Error('Expected an order array');
    return records.length;
  }, opts.storage || 'orders');
}
async function duplicateTest(browser, url, opts, actions) {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: opts.viewport });
  context.setDefaultTimeout(7000);
  try {
    await (opts.mount ?? isolate)(context, url);
    const page = await context.newPage();
    const { submit } = await open(page, url, 'duplicate', opts);
    const initial = await orders(page, opts);
    const steps = [];
    await opts.observe?.(page, { action: 'Open checkout', records: 0 });
    for (const action of actions) {
      if (action === 'reload') await page.reload();
      else if (action === 'double') await submit.dblclick();
      else await submit.click();
      await page.waitForTimeout(opts.settle);
      steps.push({ action, records: (await orders(page, opts)) - initial });
      await opts.observe?.(page, steps.at(-1));
    }
    const actual = steps.at(-1).records;
    return {
      steps,
      actual,
      expected: 1,
      ok: actual === 1,
      status: actual < 1 ? 'inconclusive' : actual > 1 ? 'duplicate' : 'pass',
    };
  } finally {
    await context.close();
  }
}
export async function probe(browser, settings) {
  const opts = { settle: 700, ...settings };
  if (!Number.isInteger(opts.settle) || opts.settle < 0 || opts.settle > 30000)
    throw Error('Invalid settle time');
  const url = target(opts.url, opts.authorized);
  const kind = classify(opts.expect);
  const rows = [];
  if (kind === 'list') {
    for (const refresh of opts.plans ?? [null, 'A', 'B']) {
      opts.onPlan?.(refresh);
      const result = await checkTabs(browser, listAdapter(url, opts), refresh);
      rows.push(result);
      opts.onResult?.(result);
    }
  } else {
    for (const actions of opts.plans ?? [['buy'], ['double'], ['buy', 'reload', 'retry']]) {
      opts.onPlan?.(actions);
      const result = await duplicateTest(browser, url, opts, actions);
      rows.push(result);
      opts.onResult?.(result);
      if (result.status === 'inconclusive') break;
    }
  }
  return { kind, expectation: opts.expect, origin: url.origin, rows, ok: rows.every((row) => row.ok) };
}
