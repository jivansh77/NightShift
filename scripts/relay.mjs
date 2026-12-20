import { execFileSync } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { consult } from '../src/tirion.mjs';
import { unfence, runPath } from '../src/boundary.mjs';
const site = 'https://ghost-user-nightshift.vercel.app';
const dir = runPath(process.argv[2]);
mkdirSync(dir, { recursive: true, mode: 0o700 });
function request(action, advice) {
  const body = JSON.stringify({ key: process.env.GHOST_WATCH_KEY, action, advice });
  const headers = [
    'Content-Type: application/json',
    'Origin: ' + site,
    'X-Relay-Key: ' + process.env.GHOST_RELAY_KEY,
  ];
  const config =
    headers.map((header) => 'header = ' + JSON.stringify(header)).join('\n') +
    '\ndata-binary = ' +
    JSON.stringify(body) +
    '\n';
  const raw = execFileSync(
    '/usr/bin/curl',
    ['-q', '-fsS', '--max-time', '25', '--config', '-', site + '/api/watch'],
    { input: config, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] },
  );
  return JSON.parse(raw);
}
async function advise(state) {
  const round = state.rounds.length;
  const path = dir + '/' + round + '.json';
  if (!existsSync(path)) {
    const input = state.rounds.map(({ tests, device }) => ({ tests, device }));
    const prompt =
      'Review these browser results for a staged website. ' +
      JSON.stringify(input) +
      ' Write a specific one-sentence developer recommendation based only on the observations. Choose which visitor to retest next, 0 for opening the page, 1 for following visible navigation, 2 for a narrow phone. Output only JSON {"note":"your recommendation","next":1}.';
    const result = await consult(prompt, dir + '/agent-' + round);
    if (result.status !== 'completed') throw Error('No advice');
    const { note, next } = JSON.parse(unfence(result.text));
    if (typeof note !== 'string' || note.length > 400 || ![0, 1, 2].includes(next))
      throw Error('Unsupported answer');
    writeFileSync(path, JSON.stringify({ round, session: result.session, note, next }), { mode: 0o600 });
  }
  request('advice', JSON.parse(readFileSync(path, 'utf8')));
  console.log('Advice saved for round', round);
}
let failures = 0;
const until = Date.now() + 7 * 3600000;
while (Date.now() < until) {
  try {
    const { state } = request('status');
    if (
      state.kind !== 'explore' ||
      state.site !== 'Sample app' ||
      ['stopped', 'held'].includes(state.status)
    )
      break;
    if (state.status !== 'running' && state.rounds.length && !state.rounds.at(-1).advice)
      await advise(state);
    failures = 0;
    if (state.status === 'complete') break;
    const due = Date.parse(state.started) + state.interval * 1000 * state.rounds.length;
    await wait(Math.max(20000, Math.min(1800000, due - Date.now() + 15000)));
  } catch {
    console.log('Check deferred', new Date().toISOString());
    if (++failures > 3) break;
    await wait(30000);
  }
}
