import { matrix, assess } from './personas.mjs';
import { launch, replay } from './browser.mjs';
import { join } from 'path';

export async function runSuite(ledger, root, phase, script, scenarios = matrix()) {
  const browser = await launch();
  const rows = [];
  let total = 0;
  let passed = 0;
  let failed = 0;
  let extraDollars = 0;

  try {
    for (const scenario of scenarios) {
      const result = await ledger.once(phase + ':' + scenario.id, async () => {
        const trace = await replay(
          browser,
          scenario,
          script,
          join(root, phase + '-' + scenario.id + '.png'),
        );
        return { ...scenario, ...assess(scenario, trace), steps: trace.steps, orders: trace.orders };
      });

      rows.push(result);
      total++;
      if (result.ok) {
        passed++;
      } else {
        failed++;
      }
      if (result.extraDollars && result.extraDollars > 0) {
        extraDollars += result.extraDollars;
      }
    }
  } finally {
    await browser.close();
  }

  const counts = { total, passed, failed, extraDollars };
  const summary = `Total: ${total}, Passed: ${passed}, Failed: ${failed}, Extra Dollars: ${extraDollars}`;
  return { summary, counts, rows };
}
