import { sites } from './sites.js';
import { showTests } from './exports.js';
import { schedule } from './watch.js';
// Only legacy case links on the original report should leave the runner.
switch (location.hash) {
  case '#duel':
    location.replace('/morning.html#duel');
    break;
  case '#david':
    location.replace('/morning.html#david');
    break;
  case '#eve':
    location.replace('/morning.html#eve');
    break;
  case '#max':
    location.replace('/morning.html#max');
    break;
  case '#todos':
    location.replace('/morning.html#todos');
    break;
}
const $ = (id) => document.getElementById(id);
const text = (tag, value) => {
  const el = document.createElement(tag);
  el.textContent = value;
  return el;
};
const visitors = {
  explore: [
    ['First visit', 'Check for visible content, heading and overflow'],
    ['Curious reader', 'Follow up to three visible same-site links'],
    ['Small phone', 'Repeat the first page at 320 pixels'],
  ],
  duplicate: [
    ['Patient buyer', 'Click once and wait'],
    ['Impatient buyer', 'Double-click the same button'],
    ['Returning buyer', 'Reload and retry the purchase'],
  ],
  list: [
    ['Two writers', 'Save in A, then B without refreshing'],
    ['First writer returns', 'Refresh A before B saves'],
    ['Second writer returns', 'Refresh B before it saves'],
  ],
};
let fixOptions,
  autoFix = false;
let selectedSite;
let sample = false,
  controller,
  report,
  position = 0,
  selected = -1,
  busy = false;
function save(filename, data, type) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([data], { type }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
}
const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
function getSecret(origin) {
  const key = 'ghost-verification:' + origin;
  let secret = localStorage.getItem(key);
  if (!secret) {
    secret = hex(crypto.getRandomValues(new Uint8Array(32)));
    localStorage.setItem(key, secret);
  }
  return secret;
}
function origin() {
  try {
    return new URL($('url').value).origin;
  } catch {
    return '';
  }
}
function address() {
  $('consent').checked = false;
  $('verify').hidden = sample || !!selectedSite || !origin();
  $('proofUrl').textContent = origin() + '/ghost-user.txt';
  $('consent').required = !$('verify').hidden;
}
$('url').oninput = () => {
  const matched = sites.find((item) => item.url === $('url').value.trim().replace(/\/?$/, '/'));
  if (matched) {
    $('url').value = '';
    mode(false, matched);
  } else address();
};
$('proof').onclick = async () => {
  try {
    const value = new TextEncoder().encode(origin() + '\n' + getSecret(origin()));
    const digest = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', value)));
    save('ghost-user.txt', 'ghost-user-v1 ' + digest + '\n', 'text/plain');
  } catch {
    message('Allow storage in this browser to generate the verification file.', true);
  }
};
function configure() {
  const kind = $('rule').value;
  $('demo').value = kind;
  $('advanced').hidden = sample || !!selectedSite || kind === 'explore';
  $('wording').hidden = sample || !!selectedSite || kind === 'explore';
  $('goal').value = '';
  $('goal').placeholder =
    kind === 'list' ? 'Both notes should survive two tabs' : 'Never charge twice for one booking';
  $('visitors').replaceChildren();
  for (const [index, [name, description]] of visitors[kind].entries()) {
    const label = document.createElement('label');
    label.className = 'visitor';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = true;
    box.value = index;
    box.onchange = preview;
    const title = text('b', name);
    title.append(text('span', description));
    label.append(box, title);
    $('visitors').append(label);
  }
  $('inputRow').hidden = kind !== 'list';
  $('keyRow').hidden = kind === 'list';
  $('items').placeholder = kind === 'list' ? '.task-row' : '.order-row';
  $('help').textContent =
    kind === 'list'
      ? 'Use a page with one visible text field. We look for Add, Save or Create, then try Enter if no button matches. Override with CSS selectors.'
      : 'Use a page with a single booking button and saved records. We look for Book, Reserve, Buy or Place order. Set the order list selector or a storage key.';
  preview();
}
function mode(demo, site) {
  sample = demo;
  selectedSite = site;
  const own = !demo && !site;
  $('own').setAttribute('aria-pressed', own);
  $('sample').setAttribute('aria-pressed', demo);
  $('external').setAttribute('aria-pressed', !!site);
  $('examples').hidden = !demo;
  $('address').hidden = !own;
  $('url').required = own;
  $('url').disabled = !own;
  $('publicSite').hidden = !site;
  $('rule').disabled = !!site;
  $('idle').querySelector('h3').textContent = site ? site.name : 'Two tabs, one lost note';
  $('idle').querySelector('p').textContent = site
    ? 'Click Start Night Shift to test this site in a fresh browser.'
    : 'Choose Watch a repair to see the bug and test a fix on a sample app. No setup needed.';
  if (site) {
    $('site').value = site.id;
    $('visit').href = site.url;
    $('visit').textContent = 'Open ' + new URL(site.url).hostname + ' →';
    $('siteTip').textContent = site.tip;
    $('rule').value = site.kind;
  }
  $('privacy').textContent = own
    ? 'Tests can create real records. Download live results before leaving this tab.'
    : 'Each test runs in a fresh browser. No real payments or notifications.';
  address();
  configure();
}
for (const item of sites) $('site').add(new Option(item.name, item.id));
const openSite = () => mode(false, sites[$('site').selectedIndex]);
$('site').onchange = openSite;
$('external').onclick = openSite;
$('own').onclick = () => mode(false);
$('sample').onclick = () => mode(true);
$('demo').onchange = () => {
  $('rule').value = $('demo').value;
  configure();
};
$('rule').onchange = configure;
const plans = () => [...$('visitors').querySelectorAll('input:checked')].map((el) => Number(el.value));
function preview() {
  if (report || busy) return;
  $('count').textContent = '0 / ' + plans().length;
}
function message(value, error = false) {
  $('message').classList.toggle('error', error);
  $('message').textContent = value;
}
function frames() {
  const current = report?.journeys[selected];
  return current?.frames ?? [];
}
function show(i) {
  const shots = frames();
  position = Math.max(0, Math.min(shots.length - 1, i));
  const frame = shots[position];
  $('prev').disabled = !position;
  $('next').disabled = position >= shots.length - 1;
  $('shot').hidden = !frame?.image;
  $('idle').hidden = !!frame?.image;
  if (frame?.image) $('shot').src = 'data:image/jpeg;base64,' + frame.image;
  const labels = { buy: 'Book', double: 'Double click', retry: 'Retry', reload: 'Reload' };
  const counts = report?.kind === 'explore' ? (frame?.issues ?? 0) : frame?.records;
  const unit = { explore: 'to review', duplicate: 'saved', list: 'visible' }[report?.kind];
  $('action').textContent = frame
    ? position +
      1 +
      '/' +
      shots.length +
      ' · ' +
      (labels[frame.action] ?? frame.action) +
      ' · ' +
      counts +
      ' ' +
      unit
    : 'Waiting for the browser';
}
$('prev').onclick = () => show(position - 1);
$('next').onclick = () => show(position + 1);
let playback;
function pause() {
  clearInterval(playback);
  playback = undefined;
  $('replay').textContent = 'Replay steps';
}
$('replay').onclick = () => {
  if (playback) {
    pause();
    return;
  }
  show(0);
  $('replay').textContent = 'Pause';
  playback = setInterval(() => {
    if (position >= frames().length - 1) {
      pause();
      return;
    }
    show(position + 1);
  }, 1000);
};
function select(index) {
  pause();
  selected = index;
  $('title').textContent = report.journeys[index].name;
  [...$('timeline').children].forEach((el, i) => el.setAttribute('aria-pressed', index === i));
  show(frames().length - 1);
}
function outcome(result) {
  if (!result) return ['Running', ''];
  if (report.kind === 'explore')
    return [
      result.ok ? 'Passed' : 'Review',
      result.issues.join(' · ') || result.observations.length + ' page(s) checked',
    ];
  if (result.status === 'inconclusive')
    return ['Unclear', 'No order observed. Check the saved item selector or storage key.'];
  if (report.kind === 'duplicate')
    return [result.ok ? 'Passed' : 'Duplicate', 'Expected 1 order · ' + result.actual + ' saved'];
  return [
    result.ok ? 'Passed' : 'Mismatch',
    'Expected 2 tasks · ' + result.actual.length + ' visible after reopening',
  ];
}
function repairView(verified) {
  $('fixTitle').textContent = verified
    ? 'Both notes survived on the repaired copy'
    : 'Can Ghost User save both notes?';
  $('fixHint').hidden = verified;
  $('tryFix').hidden = verified;
  $('fixProof').hidden = !verified;
  $('fixStatus').className = verified ? 'pass' : '';
}
function render() {
  $('timeline').replaceChildren();
  let count = 0;
  report.journeys.forEach(({ name, result }, i) => {
    const row = document.createElement('button');
    row.className = 'result';
    row.setAttribute('aria-pressed', i === selected);
    const [label, summary] = outcome(result);
    const title = text('b', name);
    title.append(text('span', summary));
    const verdict = text('strong', label);
    if (result) {
      count++;
      verdict.className = result.ok ? 'pass' : 'fail';
    }
    row.append(title, verdict);
    row.onclick = () => select(i);
    $('timeline').append(row);
  });
  $('count').textContent = count + ' / ' + report.visitors.length;
}
function complete() {
  const results = report.journeys.map((j) => j.result);
  const failed = results.filter((r) => !r.ok).length;
  const unclear = results.some((r) => r.status === 'inconclusive');
  $('status').textContent = unclear
    ? 'Inconclusive'
    : failed
      ? 'Mismatch found'
      : 'All selected checks passed';
  let summary = failed + ' of ' + results.length + ' journeys differed from the expectation.';
  if (report.kind === 'explore')
    summary =
      results.flatMap((r) => r.observations).length +
      ' page views checked. ' +
      failed +
      ' visitor(s) need review.';
  else if (unclear)
    summary = 'We couldn’t observe the order count. Check your storage settings before trying again.';
  else if (
    failed &&
    report.kind === 'list' &&
    report.visitors.length === 3 &&
    results[2].ok &&
    !results[0].ok
  )
    summary +=
      ' Refreshing B preserved both entries. Check whether it overwrites changes it never read.';
  else if (failed && report.kind === 'duplicate')
    summary += ' Check whether retries reuse the same purchase ID.';
  message(summary);
  report.summary = summary;
  if (fixOptions.site !== 'todo' && report.kind === 'list' && results.some((r) => r.missing?.length)) {
    $('fix').hidden = false;
    $('fixStatus').textContent = '';
    repairView(false);
  }
  if (fixOptions.site === 'todo' && failed) {
    report.summary += ' TodoMVC uses a different storage pattern. Download the regression test below.';
    message(report.summary);
  }
  const first = results.findIndex((r) => !r.ok);
  select(first < 0 ? 0 : first);
}
function receive(event) {
  const current = report.journeys.at(-1);
  switch (event.type) {
    case 'regressions':
      showTests(event.cases, save, selectedSite);
      break;
    case 'export-error':
      showTests([], save);
      break;
    case 'repair':
      report.repair = event.summary;
      $('beforeShot').src = 'data:image/jpeg;base64,' + event.snapshots.before;
      $('afterShot').src = 'data:image/jpeg;base64,' + event.snapshots.after;
      $('line').textContent = '+ ' + event.summary.line;
      repairView(true);
      $('status').textContent = 'Original failed · Repair verified';
      $('fixStatus').textContent = 'Verified · 3 desktop and 3 phone checks passed';
      $('fix').scrollIntoView({ block: 'nearest' });
      break;
    case 'phase':
      if ($('tryFix').disabled) $('fixStatus').textContent = event.message + '…';
      else message(event.message + '…');
      break;
    case 'plan':
      report.journeys.push({ name: report.visitors[event.index], plan: event.plan, frames: [] });
      selected = event.index;
      render();
      select(selected);
      message('Testing ' + report.visitors[event.index].toLowerCase() + '…');
      break;
    case 'frame':
      current.frames.push(event);
      if (selected === report.journeys.length - 1) show(current.frames.length - 1);
      break;
    case 'result':
      current.result = event.result;
      render();
      break;
    case 'done':
      if (!report.repair) complete();
      break;
    case 'error':
      throw Error(event.message);
  }
}
async function stream(response) {
  if (!response.headers.get('content-type')?.includes('application/x-ndjson'))
    throw Error('The browser service is unavailable. Try again in a moment.');
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const lines = (pending + value).split('\n');
    pending = lines.pop();
    for (const line of lines) if (line) receive(JSON.parse(line));
  }
  if (!report.summary) throw Error('The session ended early. Try one visitor at a time.');
}
function payload() {
  const kind = $('rule').value;
  const chosen = plans();
  if (!chosen.length) throw Error('Choose at least one visitor.');
  const options = {
    demo: sample,
    kind,
    plans: chosen,
    mobile: $('device').value === 'Phone',
    expect: $('rule').selectedOptions[0].text,
  };
  if (selectedSite) options.site = selectedSite.id;
  else if (!sample) {
    options.url = $('url').value.trim();
    if ($('goal').value.trim()) {
      options.kind = kind;
      options.expect = $('goal').value.trim();
    }
    options.secret = getSecret(origin());
    options.consent = $('consent').checked;
    for (const key of ['input', 'button', 'items', 'storage']) options[key] = $(key).value.trim();
  }
  return options;
}
function liveReport({ kind, expect, plans: chosen }) {
  return {
    kind,
    site: sample ? $('demo').selectedOptions[0].text : (selectedSite?.url ?? origin()),
    device: $('device').value,
    at: new Date().toISOString(),
    expectation: expect,
    visitors: chosen.map((i) => visitors[kind][i][0]),
    journeys: [],
  };
}
function loading(active) {
  busy = active;
  $('run').hidden = active;
  $('stop').hidden = !active;
  $('config').disabled = active;
  $('example').disabled = active;
  $('proofRun').disabled = active;
}
$('setup').onsubmit = async (e) => {
  e.preventDefault();
  if (busy) return;
  let options;
  try {
    options = payload();
  } catch (error) {
    message(error.message, true);
    return;
  }
  if ($('schedule').value !== 'live') {
    loading(true);
    $('stop').hidden = true;
    message('Scheduling browser checks…');
    try {
      await schedule(options);
      message('Scheduled. Check the report above for results.');
    } catch (error) {
      message(error.message, true);
    } finally {
      loading(false);
    }
    return;
  }
  pause();
  $('regressions').hidden = true;
  options.exportTests = true;
  report = liveReport(options);
  $('fix').hidden = true;
  fixOptions = options;
  controller = new AbortController();
  loading(true);
  selected = -1;
  show(0);
  render();
  $('outputs').hidden = true;
  $('status').textContent = 'Running';
  $('title').textContent = 'Starting shift';
  $('host').textContent = report.site;
  message('Connecting to the browser…');
  if (innerWidth < 741) $('live').scrollIntoView({ block: 'start' });
  try {
    await stream(
      await fetch('/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify(options),
      }),
    );
  } catch (error) {
    $('status').textContent = 'Incomplete';
    report.error = controller.signal.aborted
      ? 'Stopped. Actions already sent may still finish.'
      : error.message;
    message(report.error, true);
    if (!report.journeys.length) $('title').textContent = 'Couldn’t start this run';
    else
      $('timeline')
        .querySelectorAll('strong')
        .forEach((el) => {
          if (el.textContent === 'Running') el.textContent = 'Incomplete';
        });
  } finally {
    loading(false);
    $('outputs').hidden = !report.journeys.length;
    if (autoFix && !$('fix').hidden) await testFix();
    autoFix = false;
  }
};
async function testFix() {
  if (busy) return;
  loading(true);
  $('tryFix').disabled = true;
  $('fixStatus').className = '';
  $('fixStatus').textContent = 'Reproducing the bug on a copy…';
  controller = new AbortController();
  $('fix').scrollIntoView({ block: 'center' });
  try {
    await stream(
      await fetch('/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ ...fixOptions, repair: true }),
      }),
    );
    if (!report.repair) throw Error('No repair result arrived. Try again.');
  } catch (error) {
    $('fixStatus').className = 'fail';
    $('fixStatus').textContent = error.message;
  } finally {
    message(report.summary);
    loading(false);
    $('tryFix').disabled = false;
  }
}
$('tryFix').onclick = testFix;
$('proofRun').onclick = () => {
  if (busy) return;
  $('rule').value = 'list';
  mode(true);
  autoFix = true;
  $('schedule').value = 'live';
  $('schedule').onchange();
  $('setup').requestSubmit();
};
$('example').onclick = () => {
  $('rule').value = 'duplicate';
  mode(true);
  $('schedule').value = 'live';
  $('schedule').onchange();
  $('setup').requestSubmit();
};
$('stop').onclick = () => controller?.abort();
$('download').onclick = () =>
  save('ghost-run.json', JSON.stringify(report, null, 2), 'application/json');
$('print').onclick = () => globalThis.print();
const requestedSite = new URLSearchParams(location.search).get('site');
mode(false, sites.find((item) => item.id === requestedSite));
