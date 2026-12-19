import { readFileSync } from 'node:fs';
import { office, policies } from './box-office.mjs';

const kioskScript = readFileSync(new URL('../fixture/kiosk.js', import.meta.url), 'utf8');

export async function experiment(browser, scenario, script, screenshot, html, capture) {
  const service = office(policies(script), scenario);
  const contexts = [];
  const runBuyer = async (id) => {
    const context = await browser.newContext({
      viewport: scenario.mobile ? { width: 390, height: 740 } : { width: 840, height: 580 },
      serviceWorkers: 'block',
    });
    contexts.push(context);
    context.setDefaultTimeout(10000);
    let attempt = 0;
    await context.route('**/*', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== 'https://ghost.test') return route.abort();
      if (url.pathname === '/kiosk.js')
        return route.fulfill({ contentType: 'application/javascript', body: kioskScript });
      if (url.pathname === '/book.js')
        return route.fulfill({ contentType: 'application/javascript', body: script });
      if (url.pathname === '/')
        return route.fulfill({
          contentType: 'text/html',
          body: html,
          headers: {
            'content-security-policy':
              "default-src 'none'; style-src 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'none'",
          },
        });
      if (request.method() !== 'POST' || url.pathname !== '/reserve') return route.abort();
      attempt++;
      const drop = scenario.family === 'outage' && attempt <= scenario.drops;
      if (drop && scenario.loss === 'before') return route.abort();
      const result = await service.submit({ ...request.postDataJSON(), attempt });
      if (drop) return route.abort();
      return route.fulfill({ json: result });
    });
    const page = await context.newPage();
    const params = new URLSearchParams({
      intent: id,
      family: scenario.family,
      seats: scenario.seats ?? '',
      qty: scenario.initial ?? scenario.qty,
    });
    await page.goto('https://ghost.test/?' + params);
    return page;
  };
  try {
    const pages = [await runBuyer('A')];
    if (scenario.family === 'race') pages.push(await runBuyer('B'));
    const execute = () => play(pages, scenario, service, screenshot);
    return capture ? await capture(pages, service, execute) : await execute();
  } finally {
    await Promise.all(contexts.map((ctx) => ctx.close()));
  }
}
async function play(pages, scenario, service, screenshot) {
  const steps = [];
  let receipts;

  // Initialize steps array
  const recordStep = (action, confirmation) => {
    steps.push({
      action,
      confirmation,
      orders: service.orders.length,
    });
  };

  // Family 'price' scenario setup
  if (scenario.family === 'price' && scenario.promo) {
    await pages[0].click('#promo');
    recordStep('Apply GROUP at ' + scenario.initial, null);
  }

  if (scenario.family === 'price') {
    await pages[0].selectOption('#quantity', String(scenario.qty));
    recordStep('Select ' + scenario.qty + ' tickets', null);
  }

  // Execution
  const runBuy = async (page, id) => {
    await page.click('#buy');
    await page.waitForSelector('#confirmation[data-state]:not([data-state=pending])');
    const el = await page.$('#confirmation');
    const state = await el.evaluate((e) => e.dataset.state);
    const text = await el.evaluate((e) => e.textContent);
    return { id, state, confirmation: text };
  };
  const drops = scenario.drops ?? 0;
  if (scenario.family === 'race') recordStep(scenario.seats + ' available', null);
  for (let i = 0; i <= drops; i++) {
    receipts = await Promise.all(pages.map((page, j) => runBuy(page, j ? 'B' : 'A')));
    for (const receipt of receipts) {
      let label = i ? 'Retry' : 'Book';
      if (pages.length === 2) label = 'Buyer ' + receipt.id;
      if (receipt.state === 'disconnected') label += ' · offline';
      recordStep(label, receipt.confirmation);
    }
    if (i < drops && receipts[0].state !== 'disconnected')
      throw Error('Expected a network interruption');
  }
  // Screenshots
  if (screenshot) {
    await pages[0].screenshot({ path: screenshot });
    if (pages.length > 1) {
      await pages[1].screenshot({ path: screenshot.replace('.png', '-B.png') });
    }
  }

  return { steps, orders: service.orders, receipts };
}
