import { shrink, sameIntent } from './shrink.mjs';
import { demoHtml } from './fixtures.mjs';
import { samplePage } from './roam.mjs';
import { propose } from './fix.mjs';
import { playwrightSpec } from './spec.mjs';

const gestures = { buy: 'Buy', reload: 'Reload', double: 'Double-click', retry: 'Retry' };
const anchors = ['Open two tabs', 'Save in A', 'Save in B', 'Reopen'];

// Only drop optional actions when the shorter run still exhibits the same failure.
function loss(row) {
  return row.expected.map((label) => row.actual.filter((x) => x === label).length).join(',');
}
function compatible(kind, row, candidate) {
  if (kind === 'duplicate') return candidate.status === 'duplicate';
  return !candidate.ok && loss(row) === loss(candidate);
}
function stepsOf(kind, plan) {
  if (kind === 'duplicate') return plan;
  const steps = [...anchors];
  if (plan) steps.splice(2, 0, 'Refresh ' + plan);
  return steps;
}
function validPlan(kind, actions) {
  if (kind === 'duplicate') return sameIntent(actions, ['first']) ? actions : undefined;
  // Both writers and the final read are part of the assertion.
  if (!anchors.every((step) => actions.includes(step))) return undefined;
  return actions.find((step) => step.startsWith('Refresh '))?.at(-1) ?? null;
}
function formatSteps(kind, actions) {
  return kind === 'list' ? actions : actions.map((action) => gestures[action]);
}

async function minimize(kind, entry, history, replay) {
  const original = stepsOf(kind, entry.plan);
  const check = async (actions) => {
    const plan = validPlan(kind, actions);
    if (plan === undefined) return false;
    const key = JSON.stringify(plan);
    let result = history.get(key);
    if (!result && replay) {
      result = await replay(plan);
      history.set(key, result);
    }
    return result && compatible(kind, entry.result, result);
  };
  const { actions } = await shrink(original, check);
  const plan = validPlan(kind, actions);
  if (replay && !compatible(kind, entry.result, await replay(plan))) return null;
  return {
    plan,
    steps: formatSteps(kind, actions),
    original: original.length,
    confirmed: Boolean(replay),
  };
}

function pageCases(entry, viewport, start) {
  const narrow = entry.plan === 'narrow';
  const size = narrow ? { width: 320, height: 700 } : viewport;
  return entry.result.observations.flatMap(({ path, issues }) => {
    const checks = [];
    if (issues.some((s) => s.startsWith('Page returned HTTP '))) checks.push('status');
    if (issues.includes('No visible text')) checks.push('text');
    if (issues.includes('No main heading')) checks.push('heading');
    if (issues.some((s) => s.startsWith('Horizontal overflow by '))) checks.push('width');
    if (!checks.length) return [];
    const destination = path === start ? null : path;
    return [
      {
        viewport: size,
        path: destination,
        checks,
        steps: [
          'Open ' + (destination ?? 'start page') + ' at ' + size.width + ' px',
          ...checks.map(
            (key) =>
              ({
                status: 'Check HTTP status',
                text: 'Check text',
                heading: 'Check heading',
                width: 'Check page width',
              })[key],
          ),
        ],
      },
    ];
  });
}

function example(kind, item) {
  if (kind === 'explore') return samplePage(item.path ?? '/explore');
  const body = demoHtml(kind);
  const response = { status: 200, contentType: 'text/html', body };
  if (kind === 'list') {
    const source = body.split('<script>')[1].split('</script>')[0];
    response.repaired = body.replace(source, () => propose(source).candidate);
  }
  return response;
}

// A retry may already have duplicated an order at an earlier observation.
// Prefer a full independent visit whenever one exists for that same prefix.
function observations(kind, entries) {
  const history = new Map(entries.map(({ plan, result }) => [JSON.stringify(plan), result]));
  if (kind !== 'duplicate') return history;
  for (const { plan, result } of entries) {
    if (result.status !== 'duplicate') continue;
    result.steps?.forEach(({ records }, i) => {
      const key = JSON.stringify(plan.slice(0, i + 1));
      if (records > 1 && !history.has(key)) history.set(key, { status: 'duplicate' });
    });
  }
  return history;
}

// The only data from an external app that can enter a spec is a selected link path
// and user-supplied control settings. Do not serialize the request or captured frames.
export async function regressionCases({ kind, demo, viewport, selectors, start, entries, replay }) {
  const history = observations(kind, entries);
  const found = new Map();
  for (const entry of entries) {
    if (entry.result.ok || entry.result.status === 'inconclusive') continue;
    if (kind === 'explore') {
      for (const item of pageCases(entry, viewport, start)) found.set(JSON.stringify(item), item);
      continue;
    }
    const item = await minimize(kind, entry, history, demo ? replay : null);
    if (!item) continue;
    const key = JSON.stringify(item.plan);
    const previous = found.get(key);
    if (!previous || item.original > previous.original) found.set(key, { ...item, viewport });
  }
  return Array.from(found.values(), (item, i) => {
    const filename = 'ghost-' + kind + '-' + (i + 1) + '.spec.mjs';
    const sample = demo ? example(kind, item) : null;
    const spec = playwrightSpec({ kind, item, sample, selectors, filename });
    return {
      filename,
      steps: item.steps,
      original: item.original,
      confirmed: item.confirmed,
      sample: demo,
      paired: Boolean(sample?.repaired),
      writes: kind !== 'explore',
      spec,
    };
  });
}
