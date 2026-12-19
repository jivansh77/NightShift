import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { proof, publicAddress, publicURL, verifiedSite } from '../server/network.mjs';
import { settings, run } from '../server/runner.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
test('IPv4 pinning excludes non-public destinations and DNS answers', async () => {
  for (const ip of [
    '127.0.0.1',
    '10.1.2.3',
    '192.168.1.1',
    '169.254.169.254',
    '::1',
    '::ffff:10.0.0.1',
    '0.0.0.0',
    '172.16.0.1',
    '100.64.0.3',
    '224.0.0.1',
  ])
    assert.throws(() => publicAddress(ip));
  for (const url of [
    'http://test.example',
    'https://localhost',
    'https://127.1/',
    'https://[::1]',
    'https://staging.test:9443/',
    'https://user:pass@staging.test',
    'https://staging.test/?a=b',
  ])
    assert.throws(() => publicURL(url));
  const url = new URL('https://example.org');
  await assert.rejects(
    verifiedSite(
      url,
      'x',
      async () => ['8.8.8.8', '127.0.0.1'],
      async () => assert.fail('Must not request'),
    ),
  );
});
test('proof belongs to the browser and origin, then only same-origin requests use the verified IP', async () => {
  const key = randomBytes(32).toString('hex');
  const url = new URL('https://staging.example.org/site');
  const lookup = async () => ['8.8.8.8'];
  const file = Buffer.from(proof(key, url.origin));
  assert.notEqual(file.toString(), proof(key, 'https://example.org'));
  const calls = [];
  const get = async (target, address) => {
    calls.push([target.href, address]);
    return { body: file, status: 200, headers: {} };
  };
  await assert.rejects(verifiedSite(url, 'incorrect', lookup, get), /Verification failed/);
  const handle = await verifiedSite(url, key, lookup, get);
  const visit = (href) =>
    handle({
      request: () => ({
        url: () => href,
        method: () => 'GET',
        postDataBuffer: () => null,
        headers: () => ({}),
      }),
      abort: () => false,
      fulfill: () => true,
    });
  assert.equal(await visit('https://different.example.org/'), false);
  assert.equal(await visit(url.href), true);
  assert.deepEqual(calls, [
    [url.origin + '/ghost-user.txt', '8.8.8.8'],
    [url.origin + '/ghost-user.txt', '8.8.8.8'],
    [url.href, '8.8.8.8'],
  ]);
});
test('only predefined visitors, supported goals, and verified site inputs are accepted', () => {
  const data = { url: 'https://staging.example.org', expect: 'one order on retry', plans: [2] };
  assert.throws(() => settings(data));
  assert.throws(() => settings({ ...data, demo: true, plans: [99] }));
  assert.throws(() => settings({ ...data, demo: true, expect: 'anything' }));
  const opts = settings({ ...data, demo: true });
  assert.deepEqual(opts.plans, [['buy', 'reload', 'retry']]);
  assert.equal(opts.url.hostname, 'example.test');
});
test('deployed runner records real Chromium evidence for both apps', async () => {
  const page = readFileSync(fileURLToPath(new URL('../public/index.html', import.meta.url)), 'utf8');
  for (const [kind, outcomes] of [
    ['duplicate', [true, false, false]],
    ['list', [false, false, true]],
  ]) {
    const events = [];
    const rule = page
      .split('id="rule"')[1]
      .split('value="' + kind + '"')[1]
      .split('>')[1]
      .split('<')[0]
      .trim();
    await run(
      { demo: true, expect: rule, plans: [0, 1, 2], mobile: kind === 'list' },
      (e) => events.push(e),
      AbortSignal.timeout(45000),
    );
    assert.deepEqual(
      events.filter((e) => e.type === 'result').map((e) => e.result.ok),
      outcomes,
    );
    assert.equal(
      events.filter((e) => e.type === 'frame' && e.image).length,
      kind === 'duplicate' ? 8 : 14,
    );
    assert.equal(events.at(-1).type, 'done');
  }
});
