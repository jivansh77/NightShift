import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { candidateGate } from '../src/approval.mjs';

test('a passing project check cannot approve an untested candidate', () => {
  const sha = execFileSync('/usr/bin/git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const verification = { status: 'verified', digest: '0'.repeat(64) };
  assert.equal(candidateGate(verification, {}, sha).reason, 'Candidate differs from the tested file');
  assert.equal(candidateGate(verification, { failed: 1 }, sha).reason, 'Extended checks failed');
  assert.equal(candidateGate({ status: 'held' }, null, sha).status, 'blocked');
  for (const invalid of [undefined, 'HEAD', '--help', sha + '\n'])
    assert.equal(candidateGate(verification, null, invalid).status, 'blocked');
});
