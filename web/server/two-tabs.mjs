import { isDeepStrictEqual } from 'node:util';

export async function checkTabs(browser, adapter, refresh) {
  const steps = [];
  const context = await browser.newContext({
    serviceWorkers: 'block',
    viewport: adapter.viewport ?? { width: 840, height: 640 },
  });
  context.setDefaultTimeout(7000);
  const record = async (action, page) => {
    const item = { action, stored: await adapter.stored(page) };
    steps.push(item);
    await adapter.observe?.(page, { action, records: item.stored.length });
  };
  const open = async (id) => {
    const page = await context.newPage();
    await adapter.open(page, id);
    return page;
  };
  try {
    await adapter.mount(context);
    const pageA = await open('A');
    const pageB = await open('B');
    await record('Open two tabs', pageB);
    await adapter.submit(pageA, 'A');
    await record('Save in A', pageA);
    if (refresh) {
      await (refresh === 'B' ? pageB : pageA).reload();
      await record('Refresh ' + refresh, refresh === 'A' ? pageA : pageB);
    }
    await adapter.submit(pageB, 'B');
    await record('Save in B', pageB);
    await Promise.all([pageA.close(), pageB.close()]);
    const reopened = await open('A');
    await record('Reopen', reopened);
    const actual = await adapter.read(reopened);
    const expected = adapter.expected;
    const sorted = (items) => items.toSorted((a, b) => a.localeCompare(b, 'en'));
    const ok = isDeepStrictEqual(sorted(expected), sorted(actual));
    return {
      refresh,
      expected,
      actual,
      missing: expected.filter((item) => !actual.includes(item)),
      ok,
      steps,
    };
  } finally {
    await context.close();
  }
}
