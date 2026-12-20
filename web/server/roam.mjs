const unsafeAction =
  /(?:^|[\s/_-])(?:delete|remove|signout|logout|unsubscribe|pay|checkout|purchase|confirm|admin|settings|reset|invite|accept|cancel|revoke|destroy)(?:$|[\s/_-])/i;
export function chooseLinks(links, start) {
  const seen = new Set([start.href]);
  const allowed = [];
  for (const { href, label } of links) {
    if (!URL.canParse(href)) continue;
    const url = new URL(href);
    if (
      seen.has(url.href) ||
      url.origin !== start.origin ||
      url.search ||
      url.hash ||
      url.username ||
      url.password
    )
      continue;
    if (!/^\/[a-z\d/_-]{0,90}$/i.test(url.pathname) || unsafeAction.test(url.pathname + ' ' + label))
      continue;
    seen.add(url.href);
    allowed.push(url);
    if (allowed.length === 3) break;
  }
  return allowed;
}
async function visit(page, url) {
  const response = await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(280);
  const findings = await page.evaluate(() => {
    const root = document.documentElement;
    const issues = [];
    if (!document.body?.innerText.trim()) issues.push('No visible text');
    if (!document.querySelector('h1,[role="heading"]')) issues.push('No main heading');
    if (root.scrollWidth > root.clientWidth + 4)
      issues.push('Horizontal overflow by ' + (root.scrollWidth - root.clientWidth) + ' px');
    const links = Array.from(
      document.querySelectorAll('nav a[href],header a[href],main a[href],[role="navigation"] a[href]'),
    )
      .filter((el) => el.checkVisibility() && el.innerText.trim() && !el.download)
      .slice(0, 25)
      .map((el) => ({ href: el.href, label: el.innerText.slice(0, 100) }));
    return { issues, links };
  });
  if (!response?.ok())
    findings.issues.unshift('Page returned HTTP ' + (response?.status() ?? 'unknown'));
  return findings;
}
export async function roam(browser, opts) {
  const context = await browser.newContext({ viewport: opts.viewport, serviceWorkers: 'block' });
  try {
    await opts.mount(context);
    const page = await context.newPage();
    let targets = [opts.url];
    for (const plan of opts.plans) {
      opts.onPlan(plan);
      const observations = [];
      if (plan === 'navigation') {
        const { links } = await visit(page, opts.url);
        targets = chooseLinks(links, opts.url);
        if (!targets.length) {
          await opts.observe(page, { action: 'Look for visible links' });
          opts.onResult({
            status: 'inconclusive',
            ok: false,
            observations,
            issues: ['No eligible links on this page'],
          });
          continue;
        }
      } else {
        targets = [opts.url];
        await page.setViewportSize(plan === 'narrow' ? { width: 320, height: 700 } : opts.viewport);
      }
      for (const target of targets) {
        let issues;
        try {
          ({ issues } = await visit(page, target));
        } catch {
          issues = ['Could not load this page in the test browser'];
        }
        observations.push({ path: target.pathname, issues });
        await opts.observe(page, { action: target.pathname, issues: issues.length });
      }
      const issues = observations.flatMap((row) => row.issues.map((issue) => row.path + ' · ' + issue));
      opts.onResult({
        ok: !issues.length,
        status: issues.length ? 'review' : 'pass',
        issues,
        observations,
      });
    }
  } finally {
    await context.close();
  }
}
export function samplePage(path) {
  const home = path === '/explore';
  const pricing = path === '/plans';
  const title = home ? 'Good days outdoors' : pricing ? 'Trail passes' : 'Page unavailable';
  const content = home
    ? 'Choose a trail pass or get help with your trip.'
    : pricing
      ? 'Day ticket · $12 &nbsp;&nbsp; Weekend · $20'
      : 'This link no longer works.';
  return {
    status: home || pricing ? 200 : 404,
    contentType: 'text/html',
    body: `<!doctype html><html lang="en"><meta charset="utf-8"><style>
 body{margin:0;background:#ebf3e6;color:#254838;font:18px/1.5 sans-serif}nav{padding:24px;background:#143f32;color:white}a{color:#f5ef9d;margin-left:12px}main{margin:22px;padding:18px;background:#fff;border-radius:14px;min-width:${home ? '356' : '0'}px}h1{letter-spacing:-1px;font-size:34px;margin-top:0}</style>
 <nav>Fern Park <a href="/plans">Passes</a><a href="/help">Help</a></nav><main><h1>${title}</h1><p>${content}</p></main></html>`,
  };
}
