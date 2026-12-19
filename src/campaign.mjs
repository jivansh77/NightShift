import { direct } from './director.mjs';
import { launch, replay } from './browser.mjs';
import { assess } from './personas.mjs';
import { publish } from './report.mjs';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export async function campaign(ledger, root, minutes, live) {
  if (minutes === 0) return { status: 'skipped' };

  const state = ledger.get('explore') || { jobs: 0, failed: 0, elapsedMs: 0, examples: [] };
  const focus = ledger.get('history')?.focus;
  const verified = ledger.get('tool:verify')?.status === 'verified';
  const original = readFileSync('fixture/book.js', 'utf8');
  const baseline = verified ? join(root, 'candidate.js') : 'fixture/book.js';

  const script = readFileSync(baseline, 'utf8');
  if (verified && createHash('sha256').update(script).digest('hex') !== ledger.get('tool:verify').digest)
    throw Error('Candidate changed');
  const previous = state.elapsedMs;
  let last = previous;
  state.target = verified ? 'candidate' : 'baseline';
  state.guests ??= [];
  let browser;
  try {
    browser = await launch();
    const startTime = performance.now();
    const targetMs = minutes * 60 * 1000;

    while (state.elapsedMs < targetMs) {
      const n = state.jobs;
      const hour = Math.floor(state.elapsedMs / 3600000);
      const guest = live && state.guests.length <= hour ? await direct(ledger, root, hour, state) : null;
      const scenario =
        guest?.scenario ?? scheduled(n - state.guests.filter((g) => g.scenario).length, focus);
      let trace, before;
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          if (guest?.scenario && verified && !before) {
            const originalTrace = await replay(browser, scenario, original);
            before = assess(scenario, originalTrace);
          }
          trace = await replay(browser, scenario, script);
          break;
        } catch (error) {
          ledger.event('browser.retry', { job: n, attempt });
          if (attempt === 3) throw error;
          await browser.close().catch(() => {});
          browser = await launch();
        }
      }
      const result = assess(scenario, trace);

      if (guest) {
        const entry = {
          ...guest,
          before,
          result: guest.scenario ? result : undefined,
          verdict: guest.scenario ? result.status : null,
        };
        state.guests.push(entry);
        ledger.event('guest.result', entry);
      }
      const family = scenario.family ?? 'retry';
      state.families ??= {};
      state.families[family] = (state.families[family] ?? 0) + 1;
      if (scenario.targeted) state.targeted = (state.targeted ?? 0) + 1;
      state.jobs++;
      state.elapsedMs = previous + performance.now() - startTime;

      if (!result.ok) {
        state.failed++;
        if (state.examples.length < 5) {
          state.examples.push({ scenario, trace });
        }
      }

      ledger.set('explore', state);
      if (state.elapsedMs - last < 60000 && state.elapsedMs < targetMs) continue;
      last = state.elapsedMs;
      ledger.event('progress', { jobs: state.jobs, failed: state.failed, elapsedMs: state.elapsedMs });
      ledger.exportLog();
      await publish(ledger, root);
    }
  } finally {
    if (browser) await browser.close();
  }

  return { status: 'completed', ...state };
}

export function journey(n) {
  const qty = (n % 4) + 1;
  const mobile = Math.floor(n / 4) % 2 === 0;
  const orders = Math.floor(n / 8) % 2 === 0 ? ['first'] : ['first', 'second'];
  const base4 = Math.floor(n / 16);
  const retries = [];
  let temp = base4;
  while (temp > 0 || retries.length === 0) {
    const digit = temp % 4;
    const seq = [['retry'], ['reload', 'retry'], ['twin', 'retry'], ['double']][digit];
    retries.push(...seq);
    temp = Math.floor(temp / 4);
    if (temp === 0) break;
  }

  const actions = ['buy'];
  if (orders.includes('second')) actions.push('again', 'buy');

  return { qty, mobile, expectedIds: orders, actions: actions.concat(retries) };
}

// Rotate all four fault families. Repeat finite fault conditions with varied quantities and viewports.
export function variation(n) {
  const index = Math.floor(n / 4);
  const qty = 1 + (index % 4);
  const mobile = Math.floor(index / 4) % 2 === 1;
  const round = Math.floor(index / 8);
  switch (n % 4) {
    case 1:
      return { family: 'race', mobile, qty, seats: qty + (round % (qty + 1)) };
    case 2:
      return {
        family: 'outage',
        mobile,
        qty,
        drops: 1 + (Math.floor(round / 2) % 3),
        loss: round % 2 ? 'before' : 'after',
      };
    case 3:
      return { family: 'price', mobile, qty, initial: 1 + (round % 4), promo: round % 5 !== 4 };
    default:
      return journey(index);
  }
}

// Insert a focused probe before every full rotation. Keep the regular cases in order.
export function scheduled(n, focus) {
  const offset = ['retry', 'race', 'outage', 'price'].indexOf(focus);
  if (offset < 0) return variation(n);
  const round = Math.floor(n / 5);
  if (n % 5 === 0) return { ...variation((round + 11) * 4 + offset), targeted: true };
  return variation(n - round - 1);
}
