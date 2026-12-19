import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readGate } from './gate.mjs';

export function candidateGate(verification, explore, sha) {
  if (!sha) return { status: 'blocked', reason: 'Awaiting candidate commit' };
  if (typeof sha !== 'string' || !/^[0-9a-f]{40}$/.test(sha)) {
    return { status: 'blocked', sha, reason: 'invalid or missing SHA' };
  }

  // Verification status check
  if (verification?.status !== 'verified') {
    return { status: 'blocked', sha, reason: 'Local verification did not pass' };
  }

  // Exploration failure check
  if (explore?.failed > 0) {
    return { status: 'blocked', sha, reason: 'Extended checks failed' };
  }

  // Check fixture/book.js existence and contents
  let fileContents;
  try {
    fileContents = execFileSync('/usr/bin/git', ['show', `${sha}:fixture/book.js`]);
  } catch {
    return { status: 'blocked', sha, reason: 'could not read fixture/book.js' };
  }

  // Verify SHA256 digest
  const hash = createHash('sha256').update(fileContents).digest('hex');
  if (hash !== verification.digest) {
    return { status: 'blocked', sha, reason: 'Candidate differs from the tested file' };
  }

  return readGate(sha);
}

export function recordGate(ledger, sha) {
  const gate = candidateGate(ledger.get('tool:verify'), ledger.get('explore'), sha);
  ledger.set('gate', gate);
  ledger.event('sonar', gate);
  return gate;
}
