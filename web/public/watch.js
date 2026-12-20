const get = (id) => document.getElementById(id);
const storage = 'ghost-has-run';
const sample = new URLSearchParams(location.search).get('sample');
let timer;
const node = (tag, label) => {
  const el = document.createElement(tag);
  el.textContent = label;
  return el;
};
const time = (value) =>
  new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
async function request(action, options) {
  const response = await fetch('/api/watch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      key: sample || undefined,
      action: sample ? 'sample' : action,
      options,
    }),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.message || 'Could not read the scheduled report');
  if (!sample && ['rehearsal', 'overnight'].includes(action)) localStorage.setItem(storage, 'yes');
  return result.state;
}
function render(state) {
  const active = ['queued', 'waiting', 'running'].includes(state.status);
  const current = state.rounds.length;
  const next = new Date(Date.parse(state.started) + current * state.interval * 1000);
  get('watch').hidden = false;
  get('watchStatus').textContent = state.status + ' · ' + current + ' / ' + state.total + ' rounds';
  get('watchTitle').textContent =
    state.site +
    ' · ' +
    { explore: 'Navigation', duplicate: 'Order retries', list: 'Two tabs' }[state.kind];
  const pending = state.status === 'waiting' ? 'Next check around ' + time(next) + '. ' : '';
  get('watchMessage').textContent =
    state.message ??
    (active
      ? pending + 'You can close this tab. Return in this browser to see the report.'
      : 'Started ' + time(state.started) + '. Report available for up to 72 hours.');
  get('watchStop').hidden = !active || !!sample;
  get('schedule').disabled = active || !!sample;
  get('rounds').replaceChildren();
  for (const row of state.rounds.toReversed()) {
    const item = document.createElement('article');
    item.append(node('b', time(row.started) + ' · ' + row.device));
    const labels = row.tests.map((t) => {
      const counts = t.expected !== undefined ? ' (' + t.actual + '/' + t.expected + ' saved)' : '';
      return (
        t.visitor + ' · ' + t.status + counts + (t.reasons?.length ? ' · ' + t.reasons.join(', ') : '')
      );
    });
    item.append(node('p', labels.join('   /   ')), node('p', row.reviewer.text));
    item.append(
      node(
        'span',
        'Omega · Planner via ' + row.planner.source + ' · Reviewer via ' + row.reviewer.source,
      ),
    );
    if (row.advice) item.append(node('p', 'Tirion · ' + row.advice.note));
    get('rounds').append(item);
  }
  get('watchDownload').onclick = () => {
    const link = document.createElement('a');
    link.download = 'night-watch.json';
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }),
    );
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  };
  clearTimeout(timer);
  if (active) timer = setTimeout(refresh, state.interval < 60 ? 11000 : 90000);
}
async function refresh() {
  try {
    render(await request('status'));
  } catch (error) {
    get('watchMessage').textContent = error.message;
  }
}
get('watchRefresh').onclick = refresh;
get('watchStop').onclick = async () => {
  try {
    render(await request('stop'));
  } catch (error) {
    get('watchMessage').textContent = error.message;
  }
};
get('schedule').onchange = () => {
  get('watchConsent').hidden = get('schedule').value === 'live';
  get('repeated').checked = false;
};
export async function schedule(options) {
  if (!get('repeated').checked) throw Error('Confirm that Ghost User can run these checks repeatedly.');
  options.repeated = true;
  const result = await request(get('schedule').value, options);
  render(result);
  get('schedule').value = 'live';
  get('schedule').onchange();
  get('watch').scrollIntoView({ block: 'start' });
}
try {
  if (sample || localStorage.getItem(storage)) void refresh();
} catch {
  get('schedule').disabled = true;
}
