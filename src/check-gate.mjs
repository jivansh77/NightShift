import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { Ledger } from './ledger.mjs';
import { readGate } from './gate.mjs';
import { publish } from './report.mjs';

const [, , id, sha] = process.argv;
if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id || '') || !/^[a-f0-9]{40}$/.test(sha || ''))
  throw Error('Expected run ID and full commit SHA');
const root = resolve('runs', id);
const ledger = new Ledger(root);
try {
  const verification = ledger.get('tool:verify');
  if (verification?.status !== 'verified') throw Error('Local checks must pass');
  const file = execFileSync('git', ['show', sha + ':fixture/book.js']);
  const matches = createHash('sha256').update(file).digest('hex') === verification.digest;
  const gate = matches
    ? readGate(sha)
    : { status: 'blocked', sha, reason: 'Candidate differs from the tested file' };
  ledger.set('gate', gate);
  ledger.event('sonar', gate);
  publish(ledger, root);
  ledger.exportLog();
  console.log(gate);
  if (gate.status !== 'passed') process.exitCode = 1;
} finally {
  ledger.close();
}
