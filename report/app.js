'use strict';
const byId = (id) => document.getElementById(id);
const put = (id, value) => {
  byId(id).textContent = value;
};
const node = (type, content, style) => {
  const el = document.createElement(type);
  if (content !== null) el.textContent = content;
  if (style) el.className = style;
  return el;
};
const cases = [
  {
    key: 'duel',
    label: 'The last seat',
    icon: 'M2 6h20v4a2 2 0 0 0 0 4v4H2v-4a2 2 0 0 0 0-4z M15 6v2m0 3v2m0 3v2',
    title: 'One seat. Two confirmations.',
    story: 'Ivy and Ali book the last seat at the same time. Both get a receipt.',
    badge: 'Oversold',
    steps: ['1 seat left', 'Both book', 'Receipts'],
    why: 'Both buyers saw one seat left. The cinema used that earlier count when saving each order. It never checked whether the other buyer had taken the seat.',
    fix: 'The cinema checks availability as it saves each order. One buyer gets the ticket and the other sees “Sold out”.',
  },
  {
    key: 'david',
    label: 'Lost connection',
    icon: 'M3 3l18 18M9 5a16 16 0 0 1 13 4M2 9l3-2m1 6 3-2m4-1 5 3m-8 4 2-1 2 1m-2 3h.1',
    title: 'No receipt. Two orders.',
    story: 'David loses his connection after the cinema saves his booking. He tries again.',
    badge: 'Duplicate',
    steps: ['Checkout', 'Offline', 'Retry'],
    why: 'David’s browser never received the first confirmation. When he tried again, the cinema assigned a new order key to the same purchase.',
    fix: 'The purchase keeps its original key across attempts. The second request returns the existing booking.',
  },
  {
    key: 'eve',
    label: 'Group discount',
    icon: 'M3 4h9l9 9-8 8-10-10z M7 8h.1',
    title: 'The third ticket costs $6 too much.',
    story: 'Eve applies GROUP to two tickets, then adds a third. Three tickets qualify for $6 off.',
    badge: 'Wrong price',
    steps: ['Apply code', 'Add ticket', 'Pay'],
    why: 'The checkout remembered a two-ticket cart. It charged the full $54 even though Eve’s final order qualified for the $48 group price.',
    fix: 'The discount uses the final ticket count. The three tickets cost $48.',
  },
  {
    key: 'max',
    label: 'Double-click',
    icon: 'M8 8l13 5-6 2-2 6z M4 4l-2-2m6 1V1M3 8H1m12-4 2-2M4 13l-2 2',
    title: 'One click too many.',
    story: 'Max double-clicks the booking button. His screen shows a single $18 receipt.',
    badge: 'Duplicate',
    steps: ['Checkout', 'Double-click', 'Check orders'],
    why: 'The receipt shows the most recent order. The original checkout saved a new order for each click, so a second $18 booking was hidden behind the first.',
    fix: 'The checkout looks up Max’s booking before saving it. The two clicks belong to one purchase.',
  },
  {
    key: 'todos',
    label: 'TodoMVC · Lost task',
    icon: 'M4 4h16v16H4z M8 12l3 3 5-6',
    title: 'Two tabs. One missing task.',
    story:
      'A saves “Book venue”. B saves “Send invites”. After reopening the list, the first task is gone.',
    badge: 'Lost update',
    why: 'The second tab saved its older copy of the list over the first tab’s work. Both writes were observed in storage, but only one survived reopening.',
  },
];
const { run, field, progress } = recording;
const dollars = (value) => '$' + value;
function stats() {
  put(
    'duration',
    Math.floor(run.elapsedMs / 3600000) +
      'h ' +
      String(Math.floor(run.elapsedMs / 60000) % 60).padStart(2, '0') +
      'm',
  );
  put('jobs', run.jobs.toLocaleString('en-US'));
  const score = (id, n, total) => byId(id).replaceChildren(String(n), node('i', ' / ' + total));
  score('failed', run.scan.failed, run.scan.total);
  score('passed', run.after.passed + run.unseen.passed, run.after.total + run.unseen.total);
  const counts = Array.from(
    { length: 30 },
    (_, i) => progress[Math.floor((progress.length * (i + 1)) / 30) - 1][1],
  );
  const rates = counts.map((value, i) => value - (counts[i - 1] ?? 0));
  rates.forEach((rate, i) => {
    const bar = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    const h = (rate / Math.max(...rates)) * 40;
    for (const [key, value] of Object.entries({
      x: i * 6,
      y: 42 - h,
      width: 4,
      height: h,
      rx: 1.5,
      fill: '#8972e7',
    }))
      bar.setAttribute(key, value);
    byId('chart').append(bar);
  });
}
let selected = 0,
  mode = 0,
  position = 0,
  timer = null;
const active = () => cases[selected];
const isTask = () => active().key === 'todos';
const taskTrace = () =>
  field.traces.find((t) => t.app === 'todos' && t.refresh === [null, 'B', 'A'][mode]);
const steps = () =>
  isTask()
    ? taskTrace().steps.map((s) => s.action.replace('Open two tabs', 'Open tabs'))
    : active().steps;
const finished = () => position === steps().length - 1;
const tabs = [];
function setupCases() {
  cases.forEach((item, index) => {
    const b = node('button', null);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', item.icon);
    svg.append(path);
    b.append(svg, item.label);
    b.onclick = () => {
      select(index, 0);
      history.replaceState(null, '', '#' + item.key);
    };
    tabs.push(b);
    byId(item.key === 'todos' ? 'independent' : 'cinema').append(b);
  });
}
function select(index, nextMode) {
  stop();
  selected = index;
  mode = nextMode;
  position = steps().length - 1;
  put('playText', 'Replay');
  tabs.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  const labels = isTask() ? ['No refresh', 'Refresh B', 'Refresh A'] : ['Original', 'After repair'];
  byId('options').replaceChildren(
    ...labels.map((name, i) => {
      const b = node('button', name);
      b.setAttribute('aria-pressed', String(i === mode));
      b.onclick = () => {
        select(selected, i);
        byId('options').children[i].focus({ preventScroll: true });
      };
      return b;
    }),
  );
  byId('track').replaceChildren(
    ...steps().map((name, i) => {
      const b = node('button', name);
      b.onclick = () => {
        position = i;
        stop();
        render();
      };
      return b;
    }),
  );
  put('number', 'Case 0' + (index + 1));
  put('appname', isTask() ? 'TodoMVC · Knockout' : 'Luna cinema');
  byId('stage').classList.toggle('tasks', isTask());
  render();
}
function ticket(caption, name, note, status, tone) {
  const card = node('div', null, 'ticket');
  const top = node('small', caption);
  const stub = node('div', null, 'stub');
  stub.append(node('span', status, 'stamp ' + tone), node('span', null, 'barcode'));
  card.append(top, node('strong', name), node('p', note), stub);
  return card;
}
function race(row) {
  const cards = row.receipts.map((receipt, i) => {
    const sold = receipt.state === 'confirmed';
    let note = '1 seat left',
      status = 'Ready',
      tone = 'wait';
    if (position === 1) {
      note = 'Booking sent';
      status = 'Waiting';
    }
    if (finished()) {
      note = sold ? '1 ticket · $18' : '0 tickets · $0';
      status = sold ? 'Confirmed' : 'Sold out';
      tone = sold ? 'ok' : '';
    }
    return ticket('Luna  /  Buyer ' + receipt.id, i ? 'Ali' : 'Ivy', note, status, tone);
  });
  const summary = [
    'Both buyers see the same last seat.',
    'Two booking requests overlap.',
    row.actual +
      ' booking' +
      (row.actual === 1 ? '' : 's') +
      ' for 1 seat · ' +
      dollars(row.actualTotal) +
      ' recorded',
  ];
  return { cards, summary: summary[position] };
}
function booking(row) {
  const key = active().key,
    price = key === 'eve',
    offline = key === 'david';
  const step = price ? row.steps[position] : row.steps[Number(position > 0)];
  const count = step.orders;
  const confirmation = step.confirmation || '';
  const saved = finished() || (!offline && !price && position === 1);
  const visible =
    offline && position === 1
      ? 'No receipt'
      : saved
        ? dollars(price ? row.actualTotal : 18)
        : 'Checkout';
  const note = price
    ? ['2 tickets · GROUP', '3 tickets · GROUP', '3 tickets'][position]
    : confirmation || '1 ticket';
  const left = ticket(
    'Customer view',
    visible,
    note.replace('Order Confirmed: ', '').replace('Connection lost · Retry', 'Connection lost'),
    saved ? 'Confirmed' : 'Pending',
    saved ? 'ok' : 'wait',
  );
  const right = ticket(
    'Saved orders',
    count + ' order' + (count === 1 ? '' : 's'),
    dollars(price && count ? row.actualTotal : 18 * count) + ' recorded',
    count > row.expected ? 'Duplicate' : 'Cinema',
    count > row.expected ? '' : 'wait',
  );
  const summary = finished()
    ? 'Expected ' + dollars(row.expectedTotal) + ' · Recorded ' + dollars(row.actualTotal)
    : active().steps[position] + ' · ' + count + ' saved';
  return { cards: [left, right], summary };
}
function todo() {
  const trace = taskTrace(),
    stored = trace.steps[position].stored;
  const cards = trace.expected.map((title, i) => {
    const found = stored.includes(title),
      lost = !found && i === 0 && position > 1;
    const card = node('div', null, 'ticket');
    card.append(
      node('small', 'Written by tab ' + (i ? 'B' : 'A')),
      node('strong', title),
      node(
        'p',
        found ? 'In storage' : lost ? 'Removed from storage' : 'Awaiting save',
        lost ? 'lost' : '',
      ),
    );
    return card;
  });
  return { cards, summary: steps()[position] + ' · ' + stored.length + ' of 2 tasks saved' };
}
function render() {
  const item = active();
  const record = recording.cases.find((x) => x.key === item.key);
  const row = mode ? record?.repair : record?.original;
  const ok = isTask() ? taskTrace().ok : row.status === 'pass';
  const view = isTask() ? todo() : item.key === 'duel' ? race(row) : booking(row);
  byId('scene').replaceChildren(...view.cards);
  put('summary', view.summary);
  const comparison = {
    duel: [
      'One seat. One confirmation.',
      'One booking goes through. The other buyer sees that the screening is sold out.',
    ],
    david: [
      'One booking survives the outage.',
      'David retries the same purchase and gets the receipt for his original booking.',
    ],
    eve: [
      'The group gets $6 off.',
      'When Eve adds the third ticket, the checkout applies the group price.',
    ],
    max: [
      'Two clicks. One order.',
      'Max still double-clicks. This time his receipt matches the number of saved orders.',
    ],
    todos:
      mode === 1
        ? ['Both tasks survive.', 'We refreshed tab B after A saved and before B added its own task.']
        : [
            'Refreshing A still loses a task.',
            'We changed only which tab refreshed. Tab B saved its older copy of the list.',
          ],
  };
  const [title, story] = mode ? comparison[item.key] : [item.title, item.story];
  put('title', title);
  put('story', story);
  put('badge', ok ? (isTask() ? 'Both saved' : 'Passed') : item.badge);
  byId('badge').classList.toggle('ok', ok);
  document.querySelector('.indicator').classList.toggle('good', ok);
  let why = ok ? item.fix : item.why;
  if (isTask() && mode === 1)
    why =
      'Refreshing B pulls in “Book venue” before B writes. Both tasks survive. This is a diagnostic control. The upstream app is unchanged.';
  if (isTask() && mode === 2)
    why =
      'Refreshing A leaves B’s old copy untouched. B still overwrites “Book venue”. In the cinema, both bookings survived all three versions of this test.';
  put(
    'lesson',
    isTask() && mode ? 'What the refresh tells us' : ok ? 'What changed' : 'What went wrong',
  );
  put('why', why);
  [...byId('track').children].forEach((b, i) => {
    b.classList.toggle('done', i < position);
    b.setAttribute('aria-current', i === position ? 'step' : 'false');
  });
}
function stop() {
  clearInterval(timer);
  timer = null;
  put('playText', finished() ? 'Replay' : 'Play');
  put('symbol', '');
}
byId('play').onclick = () => {
  if (timer) {
    stop();
    return;
  }
  if (finished()) position = 0;
  render();
  put('symbol', 'Ⅱ');
  put('playText', 'Pause');
  timer = setInterval(() => {
    position++;
    render();
    if (finished()) stop();
  }, 1500);
};
function openEvidence(method) {
  stop();
  put('dialogTitle', method ? 'How the tests work' : 'Run evidence');
  const details = byId('details');
  details.replaceChildren();
  const add = (title, body) => details.append(node('h3', title), node('p', body));
  if (method) {
    add(
      'Luna cinema',
      'A local checkout built for the experiment. Two browser sessions read the same seat count before either saves. The report replays recorded results at a slower pace. All amounts are simulated.',
    );
    add(
      'The repair',
      'Omega coordinates the checks. Tirion proposes a booking guard and settings for inventory, retries and pricing. A reviewer can revise the failing parts once. The patch passed 30 retests and 15 new checks.',
    );
    add(
      'TodoMVC',
      'A separate experiment ran the official Knockout example locally in two tabs. The same save-and-reopen test ran on Luna. Both bookings survived in all three cinema runs. Refreshing B was the only variation that kept both tasks in TodoMVC.',
    );
    const link = node('a', 'Inspect the upstream source');
    link.href = 'https://github.com/tastejs/todomvc/tree/' + field.revision + '/examples/knockoutjs';
    link.target = '_blank';
    link.rel = 'noopener';
    details.append(link);
  } else {
    add(
      '19 December 2026 · Luna cinema',
      run.heartbeats +
        ' progress records over 365 minutes of active testing. ' +
        run.failed +
        ' failures in ' +
        run.jobs.toLocaleString('en-US') +
        ' extra journeys on the repair. Counts include repeated variations.',
    );
    add(
      'What ran',
      run.families.race.toLocaleString('en-US') +
        ' seat races, ' +
        run.families.outage.toLocaleString('en-US') +
        ' connection drops, ' +
        run.families.price.toLocaleString('en-US') +
        ' pricing checks and ' +
        run.families.retry.toLocaleString('en-US') +
        ' purchase retries.',
    );
    add(
      'What didn’t run',
      'All seven optional guest plans were rejected during this shift. After a separate fix, seven new plans reproduced duplicate orders on the original and passed on the repair. Those tests are outside the overnight count.',
    );
    add(
      'Independent check · TodoMVC',
      'The field test ran separately in Chromium ' +
        field.browser +
        '. ' +
        field.source +
        ' selected tab ' +
        field.first +
        ' to refresh first. The download includes the resulting traces.',
    );
    const link = node('a', 'Download recorded results (.json)');
    link.download = 'ghost-user-results.json';
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(recording, null, 2)], { type: 'application/json' }),
    );
    details.append(link);
    byId('drawer').addEventListener('close', () => URL.revokeObjectURL(link.href), { once: true });
  }
  byId('drawer').showModal();
}
byId('evidence').onclick = () => openEvidence(false);
byId('method').onclick = () => openEvidence(true);
function openHash() {
  const id = Math.max(
    0,
    cases.findIndex((c) => '#' + c.key === location.hash),
  );
  select(id, 0);
  if (id) tabs[id].scrollIntoView({ inline: 'nearest', block: 'nearest' });
}
stats();
setupCases();
openHash();
window.addEventListener('hashchange', openHash);
