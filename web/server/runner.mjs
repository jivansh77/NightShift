import { sites } from '../public/sites.js';
import { regressionCases } from './regression.mjs';
import { roam, samplePage } from './roam.mjs';
import chromium from '@sparticuz/chromium';
import { chromium as playwright } from 'playwright-core';
import { probe, classify } from './connect.mjs';
import { demoHtml } from './fixtures.mjs';
import { repair } from './fix.mjs';
import { PublicError, publicURL, verifiedSite, staticApp } from './network.mjs';
const choices = {
  explore: ['landing', 'navigation', 'narrow'],
  duplicate: [['buy'], ['double'], ['buy', 'reload', 'retry']],
  list: [null, 'A', 'B'],
};
function destination(data, kind) {
  if (data.site !== undefined) {
    const site = sites.find((item) => item.id === data.site);
    if (!site || site.kind !== kind || data.demo || data.url || data.secret)
      throw new PublicError('Choose a listed site and its supported test.');
    if (data.repair && site.id !== 'notes')
      throw new PublicError('Only Field Notes supports this repair.');
    // Never use the public proof with a request-supplied URL or path.
    return { demo: false, site, url: new URL(site.url), proofKey: 'public-demo/' + site.id };
  }
  if (data.demo === true) return { demo: true, url: new URL('https://example.test/' + kind) };
  const url = publicURL(data.url);
  if (
    data.consent !== true ||
    typeof data.secret !== 'string' ||
    !/^[a-f0-9]{64}$/.test(data.secret)
  )
    throw new PublicError('Confirm you can run test writes on this site.');
  return { demo: false, url, proofKey: data.secret };
}

export function settings(data) {
  if (!data || typeof data.expect !== 'string' || data.expect.length > 220)
    throw new PublicError('Enter an expectation.');
  let kind;
  try {
    kind = data.kind === 'explore' ? 'explore' : classify(data.expect);
  } catch {
    throw new PublicError(
      'Choose one supported expectation. Try “both tasks survive two tabs” or “one order per retry”.',
    );
  }
  if (data.kind && data.kind !== kind)
    throw new PublicError('Your wording describes the other rule. Choose the matching rule above.');
  const target = destination(data, kind);
  const selected = data.plans;
  if (
    !Array.isArray(selected) ||
    !selected.length ||
    selected.length > 3 ||
    selected.some((i) => ![0, 1, 2].includes(i))
  )
    throw new PublicError('Select at least one visitor.');
  const plans = choices[kind].filter((_, index) => selected.includes(index));
  const selectors = {};
  for (const key of ['input', 'button', 'items', 'storage']) {
    if (!data[key] || target.demo || target.site) continue;
    if (typeof data[key] !== 'string' || data[key].length > 100 || data[key].includes('>>'))
      throw new PublicError('Use a short CSS selector or storage key.');
    selectors[key] = key === 'storage' ? data[key] : 'css=' + data[key];
  }
  if (target.site?.id === 'todo') {
    selectors.input = 'css=.new-todo';
    selectors.items = 'css=.todo-list li label';
  }
  return { kind, ...target, plans, selectors };
}
let executable;
async function launch() {
  executable ??= chromium.executablePath();
  return playwright.launch({
    executablePath: await executable,
    headless: true,
    timeout: 13000,
    args: [
      '--no-zygote',
      '--disable-gpu',
      '--disable-webgl',
      '--disable-quic',
      '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
      '--proxy-server=http://127.0.0.1:1',
      '--proxy-bypass-list=<-loopback>',
      '--host-resolver-rules=MAP * ~NOTFOUND',
    ],
    env: {
      PATH: '/usr/bin:/bin',
      HOME: '/tmp',
      LANG: 'en_US.UTF-8',
      LD_LIBRARY_PATH: process.env.LD_LIBRARY_PATH,
      FONTCONFIG_PATH: process.env.FONTCONFIG_PATH,
    },
  });
}
function sampleFiles() {
  const original = demoHtml('list');
  const parts = original.split('<script>');
  const source = parts[1].split('</script>')[0];
  return {
    html: original.replace('<script>' + source + '</script>', '<script src="app.js"></script>'),
    source,
  };
}
async function isolateFix(browser, files, emit) {
  try {
    const { summary, snapshots } = await repair(browser, files.html, files.source, (message) =>
      emit({ type: 'phase', message }),
    );
    emit({ type: 'repair', summary, snapshots });
    emit({ type: 'done' });
  } catch {
    throw new PublicError(
      'Held. The repair requires a static page with app.js, a supported localStorage append, and passing retests.',
    );
  }
}
export async function run(data, emit, signal) {
  const { demo, kind, url, plans, selectors, proofKey, site } = settings(data);
  emit({ type: 'phase', message: demo ? 'Preparing the sample app' : 'Checking site ownership' });
  let handle, files;
  if (data.repair === true) {
    if (kind !== 'list') throw new PublicError('Only lost list entries are eligible.');
    files = demo ? sampleFiles() : await staticApp(url, proofKey);
  } else if (demo) {
    handle =
      kind === 'explore'
        ? (route) => route.fulfill(samplePage(new URL(route.request().url()).pathname))
        : (route) =>
            route.request().url() === url.href
              ? route.fulfill({ contentType: 'text/html', body: demoHtml(kind) })
              : route.abort();
  } else {
    try {
      handle = await verifiedSite(url, proofKey);
    } catch (error) {
      if (error instanceof PublicError) throw error;
      throw new PublicError(
        'Cannot verify this staging site. Check that /ghost-user.txt is public over HTTPS and has no redirect.',
      );
    }
  }
  if (signal.aborted) return;
  emit({ type: 'phase', message: 'Starting a fresh Chromium browser' });
  const browser = await launch();
  const stop = () => browser.close().catch(() => {});
  signal.addEventListener('abort', stop, { once: true });
  try {
    if (signal.aborted) return;
    if (files) return await isolateFix(browser, files, emit);
    let index = 0;
    const exercise = kind === 'explore' ? roam : probe;
    const entries = [];
    const options = {
      url: kind === 'explore' ? url : url.href,
      authorized: true,
      expect: data.expect,
      plans,
      ...selectors,
      settle: demo ? 180 : 850,
      viewport: data.mobile ? { width: 390, height: 640 } : { width: 800, height: 500 },
      async mount(context) {
        context.setDefaultTimeout(6500);
        await context.routeWebSocket('**/*', (ws) => ws.close());
        await context.route('**/*', (route) => {
          if ((site || kind === 'explore') && !['GET', 'HEAD'].includes(route.request().method()))
            return route.abort();
          return handle(route).catch(() => route.abort().catch(() => {}));
        });
        context.on('page', (page) => page.on('popup', (popup) => popup.close().catch(() => {})));
      },
    };
    await exercise(browser, {
      ...options,
      onPlan(plan) {
        entries.push({ plan });
        emit({ type: 'plan', plan, index: index++ });
      },
      async observe(page, step) {
        const jpg = await page.screenshot({ type: 'jpeg', quality: 65, timeout: 3500 });
        emit({
          type: 'frame',
          ...step,
          image: jpg.length <= 125000 ? jpg.toString('base64') : null,
        });
      },
      onResult(result) {
        entries.at(-1).result = result;
        emit({ type: 'result', result });
      },
    });
    if (data.exportTests === true && entries.some(({ result }) => !result.ok)) {
      await exportFailures({ browser, emit, entries, kind, demo, selectors, options, url });
    }
    emit({ type: 'done' });
  } finally {
    signal.removeEventListener('abort', stop);
    await stop();
  }
}

async function exportFailures({ browser, emit, entries, kind, demo, selectors, options, url }) {
  try {
    emit({
      type: 'phase',
      message:
        demo && kind !== 'explore'
          ? 'Checking shorter failures in fresh sample browsers'
          : 'Building Playwright tests from recorded visits',
    });
    const cases = await regressionCases({
      kind,
      demo,
      selectors,
      entries,
      viewport: options.viewport,
      start: url.pathname,
      replay: async (plan) => {
        const { rows } = await probe(browser, { ...options, plans: [plan] });
        return rows[0];
      },
    });
    if (cases.length) emit({ type: 'regressions', cases });
  } catch {
    // Export is optional. A replay that fails to finish must not erase live observations.
    emit({ type: 'export-error' });
  }
}
