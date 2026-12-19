import { decideGate } from '../src/gate.mjs';
import { strict as assert } from 'assert';

function test() {
  const sha = '0123456789abcdef0123456789abcdef01234567';

  // 1. Success case
  const checks1 = [
    {
      head_sha: '0123456789abcdef0123456789abcdef01234567',
      app: { id: 12526, slug: 'sonarqubecloud' },
      name: 'SonarCloud Code Analysis',
      id: 100,
      status: 'completed',
      conclusion: 'success',
      output: { title: 'Analysis passed' },
    },
  ];
  assert.equal(decideGate(checks1, sha).status, 'passed');

  // 2. Stale success vs newer failure
  const checks2 = [
    {
      head_sha: sha,
      app: { id: 12526, slug: 'sonarqubecloud' },
      name: 'SonarCloud Code Analysis',
      id: 100,
      status: 'completed',
      conclusion: 'success',
      output: { title: 'Old success' },
    },
    {
      head_sha: sha,
      app: { id: 12526, slug: 'sonarqubecloud' },
      name: 'SonarCloud Code Analysis',
      id: 101,
      status: 'completed',
      conclusion: 'failure',
      output: { title: 'New failure' },
    },
  ];
  assert.equal(decideGate(checks2, sha).status, 'blocked');

  // 3. Missing check
  assert.equal(decideGate([], sha).status, 'blocked');

  // 4. Wrong provider
  const checks4 = [
    {
      head_sha: sha,
      app: { id: 9999, slug: 'other' },
      name: 'SonarCloud Code Analysis',
      id: 100,
      status: 'completed',
      conclusion: 'success',
    },
  ];
  assert.equal(decideGate(checks4, sha).status, 'blocked');

  // 5. Malformed title
  const checks5 = [
    {
      head_sha: sha,
      app: { id: 12526, slug: 'sonarqubecloud' },
      name: 'SonarCloud Code Analysis',
      id: 100,
      status: 'completed',
      conclusion: 'success',
      output: { title: 'skipped' },
    },
  ];
  assert.equal(decideGate(checks5, sha).status, 'blocked');

  assert.equal(decideGate(checks1, 'a'.repeat(40)).status, 'blocked');
  assert.equal(decideGate([{ ...checks1[0], conclusion: 'neutral' }], sha).status, 'blocked');
}

test();
