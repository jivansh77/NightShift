import { get, put, del } from '@vercel/blob';
import { send } from '@vercel/queue';
import { createHash, randomBytes } from 'node:crypto';
import { settings } from './runner.mjs';
import { verifiedSite, PublicError } from './network.mjs';

const topic = 'ghost-watch';
const access = 'private';
const digest = (key) => createHash('sha256').update(key).digest('hex');
const path = (id) => 'watch/' + id + '.json';
async function save(id, state, etag) {
  const options = { access, addRandomSuffix: false, contentType: 'application/json' };
  if (etag) {
    options.ifMatch = etag;
    options.allowOverwrite = true;
  }
  return put(path(id), JSON.stringify(state), options);
}
async function read(id) {
  const file = await get(path(id), { access, useCache: false });
  if (!file) throw new PublicError('Report not found or expired.');
  return { state: await new Response(file.stream).json(), etag: file.blob.etag };
}
async function queue(id, round, options, delaySeconds) {
  return send(
    topic,
    { id, round, options },
    { delaySeconds, retentionSeconds: 604800, idempotencyKey: id + '-' + round },
  );
}
export const storage = { save, read, queue };
async function reserve() {
  const day = new Date().toISOString().slice(0, 10);
  for (let slot = 0; slot < 10; slot++) {
    const key = 'allowance/' + day + '-' + slot;
    try {
      await put(key, 'reserved', { access, addRandomSuffix: false });
      return;
    } catch (error) {
      if (!/already exists|precondition/i.test(error.message)) throw error;
    }
  }
  throw new PublicError('Today’s hosted queue is full. Live checks remain available.');
}
export async function start(options, mode) {
  const { url, demo, kind, proofKey } = settings(options);
  if (!demo) {
    if (!options.repeated) throw new PublicError('Confirm repeated tests.');
    await verifiedSite(url, proofKey);
  }
  await reserve();
  const key = randomBytes(32).toString('hex');
  const id = digest(key);
  const full = mode === 'overnight';
  const state = {
    status: 'queued',
    kind,
    site: demo ? 'Sample app' : url.origin,
    started: new Date().toISOString(),
    interval: full ? 3600 : 40,
    total: full ? 7 : 2,
    rounds: [],
  };
  await save(id, state);
  await queue(id, 'cleanup', null, 259200);
  await queue(id, 0, { ...options, kind }, 0);
  return { key, state, share: demo ? id : undefined };
}
export async function report(key, stop) {
  if (typeof key !== 'string' || !/^[a-f0-9]{64}$/.test(key))
    throw new PublicError('Invalid report key.');
  const id = digest(key);
  const { state, etag } = await read(id);
  if (stop && ['queued', 'running', 'waiting'].includes(state.status)) {
    state.status = 'stopped';
    await save(id, state, etag);
  }
  return { state };
}
export async function shared(id) {
  if (typeof id !== 'string' || !/^[a-f0-9]{64}$/.test(id)) throw new PublicError('Invalid report.');
  const { state } = await read(id);
  if (state.site !== 'Sample app') throw new PublicError('Only sample runs can be shared.');
  return { state };
}
export async function advise(key, advice, token) {
  if (!process.env.GHOST_RELAY_KEY || token !== process.env.GHOST_RELAY_KEY)
    throw new PublicError('Relay not authorized.');
  const id = digest(key);
  const { state, etag } = await read(id);
  const last = state.rounds.at(-1);
  if (
    state.site !== 'Sample app' ||
    !last ||
    last.advice ||
    state.status === 'running' ||
    state.rounds.length !== advice.round ||
    ![0, 1, 2].includes(advice.next) ||
    typeof advice.note !== 'string' ||
    advice.note.length > 400 ||
    !/^sess_[a-f0-9]+$/.test(advice.session)
  )
    throw new PublicError('Not eligible for advice.');
  last.advice = { next: advice.next, note: advice.note, session: advice.session };
  await save(id, state, etag);
  return { saved: true };
}
export async function tick({ id, round, options }, investigate, store = storage) {
  if (!/^[a-f0-9]{64}$/.test(id)) throw Error('Bad job');
  if (round === 'cleanup') return del(path(id));
  const { state, etag } = await store.read(id);
  if (['stopped', 'complete', 'held'].includes(state.status) || round > state.rounds.length) return;
  if (round === state.rounds.length) {
    if (state.status === 'running') {
      if (Date.now() - Date.parse(state.claimed) < 90000) throw Error('Already running');
      state.status = 'held';
      state.message = 'An earlier attempt was interrupted. No writes were repeated.';
      return store.save(id, state, etag);
    }
    state.status = 'running';
    state.claimed = new Date().toISOString();
    const lock = await store.save(id, state, etag);
    try {
      const result = await investigate(options, state.rounds);
      state.rounds.push(result);
      state.status = state.rounds.length === state.total ? 'complete' : 'waiting';
    } catch {
      state.status = 'held';
      state.message =
        'Could not complete this check. Review ownership, availability and controls before running again.';
    }
    await store.save(id, state, lock.etag);
  }
  if (state.status === 'waiting') {
    const next = state.rounds.length;
    const due = Date.parse(state.started) + state.interval * 1000 * next;
    await store.queue(id, next, options, Math.max(1, Math.ceil((due - Date.now()) / 1000)));
  }
}
