import { run } from '../server/runner.mjs';
import { PublicError } from '../server/network.mjs';
let active = 0;
const counts = new Map();
function limited(address) {
  const now = Date.now();
  for (const [key, entry] of counts) if (entry.until <= now) counts.delete(key);
  const entry = counts.get(address) ?? { until: now + 60000, count: 0 };
  counts.set(address, entry);
  return ++entry.count > 8 || active >= 2;
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  const emit = (event) => {
    if (!res.destroyed) res.write(JSON.stringify(event) + '\n');
  };
  const reject = (code, message) => {
    res.statusCode = code;
    emit({ type: 'error', message });
    res.end();
  };
  if (
    req.method !== 'POST' ||
    req.headers['content-type'] !== 'application/json' ||
    req.headers.origin !== 'https://' + req.headers.host
  )
    return reject(403, 'Open Ghost User in this site to start a run.');
  if (!req.body || JSON.stringify(req.body).length > 3000) return reject(400, 'Invalid run settings.');
  if (limited(req.headers['x-real-ip'] || 'unknown'))
    return reject(429, 'The runner is busy. Try again in a minute.');
  const abort = new AbortController();
  const stop = () => abort.abort();
  const timer = setTimeout(stop, 46000);
  res.on('close', stop);
  active++;
  try {
    await run(req.body, emit, abort.signal);
  } catch (error) {
    const reason =
      error instanceof PublicError
        ? error.message
        : 'The browser could not complete this journey. Check the visible controls, allowed requests and saved records.';
    emit({
      type: 'error',
      message: abort.signal.aborted ? 'Run reached its time limit. Try one visitor.' : reason,
    });
  } finally {
    active--;
    clearTimeout(timer);
    res.end();
  }
}
