import { experiment } from './experiments.mjs';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const html = readFileSync(new URL('../fixture/shop.html', import.meta.url), 'utf8');

export function launch() {
  return chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    headless: true,
    env: {
      PATH: '/usr/bin:/bin',
      LANG: 'C.UTF-8',
    },
  });
}

export async function replay(browser, scenario, script, screenshot) {
  if (scenario.family && scenario.family !== 'retry')
    return experiment(browser, scenario, script, screenshot, html);
  const context = await browser.newContext({
    viewport: scenario.mobile ? { width: 390, height: 740 } : { width: 840, height: 580 },
    serviceWorkers: 'block',
  });

  try {
    context.setDefaultTimeout(5000);
    await context.route('**/*', (route) => {
      const url = route.request().url().split('?')[0];
      if (url === 'https://ghost.test/') {
        return route.fulfill({
          status: 200,
          contentType: 'text/html',
          body: html.replace('<script src="/kiosk.js"></script>', ''),
          headers: {
            'content-security-policy':
              "default-src 'none'; style-src 'unsafe-inline'; script-src 'self' 'unsafe-inline'; base-uri 'none'",
          },
        });
      } else if (url === 'https://ghost.test/book.js') {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: script,
        });
      } else {
        return route.abort();
      }
    });

    let page = await context.newPage();
    page.setDefaultTimeout(5000);

    const steps = [];
    let orders = [];

    async function recordStep(action) {
      const confirmation = await page
        .locator('#confirmation')
        .textContent()
        .catch(() => null);
      const ordersJson = await page.evaluate(() => localStorage.getItem('orders'));
      const currentOrders = ordersJson ? JSON.parse(ordersJson) : [];
      steps.push({
        action,
        confirmation,
        orders: currentOrders.length,
      });
      orders = currentOrders;
    }

    await page.goto(`https://ghost.test/?intent=first&qty=${scenario.qty}`);
    await recordStep('navigate');

    for (const action of scenario.actions) {
      if (action === 'buy') {
        await page.click('#buy');
      } else if (action === 'double') {
        await page.locator('#buy').dblclick();
      } else if (action === 'reload') {
        await page.reload();
      } else if (action === 'twin') {
        const url = page.url();
        page = await context.newPage();
        await page.goto(url);
      } else if (action === 'again') {
        await page.click('#again');
        await page.waitForURL((url) => url.search.includes('intent=second'));
        await page.selectOption('#quantity', String(scenario.qty));
      } else if (action === 'back') {
        await page.goBack();
      } else if (action === 'retry') {
        await page.click('#buy');
      } else {
        throw new Error('Unknown action: ' + action);
      }
      await recordStep(action);
    }

    if (screenshot) {
      await page.screenshot({ path: screenshot });
    }

    return { steps, orders };
  } finally {
    await context.close();
  }
}
