import recordings from './recordings.json' with { type: 'json' };
import impact from './impact.json' with { type: 'json' };
import { simulate } from './simulation.js';
const get = (id) => document.getElementById(id);
const node = (tag, text) => {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
};
const modes = {
  race: {
    hint: 'Two buyers book at the same instant. Give them two seats to see a fair sale.',
    fields: [
      ['seats', 'Seats left', [1, 2, 3, 4]],
      ['qty', 'Tickets each', [1, 2]],
    ],
  },
  outage: {
    hint: 'The customer sees a connection error and tries again. When did the connection drop?',
    fields: [
      ['loss', 'Disconnect', ['after', 'before']],
      ['qty', 'Tickets', [1, 2, 3, 4]],
    ],
  },
  price: {
    hint: 'GROUP takes $6 off orders of three tickets or more. Change the basket after entering the code.',
    fields: [
      ['initial', 'At entry', [2, 3, 1, 4]],
      ['qty', 'At checkout', [3, 2, 1, 4]],
    ],
  },
};
let family, run;
function configure(name) {
  family = name;
  get('hint').textContent = modes[name].hint;
  get('fields').replaceChildren();
  for (const [key, title, choices] of modes[name].fields) {
    const label = node('label', title);
    const select = document.createElement('select');
    select.id = key;
    for (const option of choices)
      select.add(new Option(key === 'loss' ? option + ' save' : option, option));
    select.onchange = execute;
    label.append(select);
    get('fields').append(label);
  }
  return execute();
}
function ticket(title, result) {
  const article = document.createElement('article');
  const count = result.orders.length;
  const total = result.orders.reduce((sum, o) => sum + o.total, 0);
  article.append(
    node('small', title),
    node('h2', count + ' booking' + (count === 1 ? '' : 's') + ' · $' + total),
  );
  for (const line of result.events) article.append(node('p', line));
  article.append(node('code', 'Saved keys  ' + (result.orders.map((o) => o.key).join(' / ') || '—')));
  return article;
}
async function execute() {
  const scenario = { family };
  for (const [key] of modes[family].fields)
    scenario[key] = key === 'loss' ? get(key).value : Number(get(key).value);
  const [original, repaired] = await Promise.all(
    [recordings.original, recordings.repaired].map((v) => simulate(v.rules, scenario)),
  );
  run = { scenario, original, repaired };
  const box = get('receipts');
  box.replaceChildren(ticket('Original', original), ticket('Tirion repair', repaired));
  const same =
    original.orders.length === repaired.orders.length &&
    original.orders[0]?.total === repaired.orders[0]?.total;
  box.classList.toggle('broken', !same);
  const reason = {
    race: 'Both saw the same seat. Only the repair checks availability again before writing.',
    outage: 'The receipt disappeared. The repair recognized the retry and returned the saved order.',
    price: 'The original priced the earlier basket. The repair checked the final quantity.',
  };
  get('verdict').textContent = same
    ? 'Both checkouts agree on the booking count and price.'
    : reason[family];
}
function choose(key, fn) {
  const buttons = document.querySelectorAll('[data-' + key + ']');
  for (const button of buttons)
    button.onclick = () => {
      for (const item of buttons) item.setAttribute('aria-pressed', item === button);
      fn(button.dataset[key]);
    };
  fn(buttons[0].dataset[key]);
}
get('run').onclick = execute;
get('download').onclick = () => {
  const link = document.createElement('a');
  link.download = 'ghost-' + family + '.json';
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(run, null, 2)], { type: 'application/json' }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
};
choose('case', configure);

const clip = get('clip');
function recording(name) {
  const { ledger, receipts } = recordings[name];
  const time = clip.currentTime;
  const playing = !clip.paused;
  clip.src = name + '.mp4';
  clip.oncanplay = () => {
    clip.oncanplay = null;
    if (time) clip.currentTime = time;
    if (playing) clip.play().catch(() => clip.pause());
  };
  const sync = () => {
    const { orders } = ledger.findLast((frame) => frame.at <= clip.currentTime);
    get('saved').textContent =
      'Saved orders · ' +
      orders.length +
      '   ' +
      orders.map((o) => 'Buyer ' + o.id + '  $' + o.total).join('   /   ');
  };
  clip.ontimeupdate = sync;
  clip.onseeked = sync;
  sync();
  get('transcript').textContent = receipts
    .map((r) => 'Buyer ' + r.id + ' · ' + r.confirmation)
    .join('   /   ');
}
choose('video', recording);
get('sample').textContent = 'Repeatability / ' + impact.runs + ' browser journeys';
function ranking(all) {
  const list = get('ranking');
  list.replaceChildren();
  for (const row of impact.ranking.slice(0, all ? impact.ranking.length : 4)) {
    const item = document.createElement('div');
    const delta = row.over
      ? '$' + row.over + ' over'
      : row.under
        ? '$' + row.under + ' under'
        : 'No difference';
    item.append(
      node('strong', row.name + ' · ' + (row.mobile ? 'phone' : 'desktop')),
      node('span', row.outcomes.join(', ') || 'pass'),
      node('span', row.failed + '/' + row.trials + ' failed'),
      node('b', delta),
    );
    list.append(item);
  }
  get('more').textContent = all ? 'Show fewer ↑' : 'Show all ' + impact.ranking.length + ' scenarios ↓';
  get('more').onclick = () => ranking(!all);
}
ranking(false);
