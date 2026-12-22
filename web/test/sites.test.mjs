import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sites } from '../public/sites.js';
import { settings } from '../server/runner.mjs';
import { proof, verifiedSite } from '../server/network.mjs';
import { repair } from '../server/fix.mjs';
import { chromium } from 'playwright-core';

const list = {
  site: 'todo',
  kind: 'list',
  expect: 'Both tasks survive two tabs',
  plans: [0, 1, 2],
};
test('live presets restrict the domain, controls, rule and repair independently of browser input', () => {
  assert.throws(() => settings({ ...list, site: 'other' }));
  assert.throws(() => settings({ ...list, url: 'https://example.org/' }));
  assert.throws(() => settings({ ...list, site: 'luna' }));
  assert.throws(() => settings({ ...list, demo: true }));
  assert.throws(() => settings({ ...list, repair: true }));
  assert.throws(() =>
    settings({ ...list, site: undefined, url: 'https://example.org/', consent: true }),
  );
  const options = settings({ ...list, button: '#unrelated', input: '#unrelated' });
  assert.equal(options.demo, false);
  assert.equal(options.url.href, 'https://todomvc-nightshift.vercel.app/');
  assert.deepEqual(options.selectors, { input: 'css=.new-todo', items: 'css=.todo-list li label' });
});

test('each preset still requires an opt-in file on its own public origin', async () => {
  const lookup = async () => ['8.8.8.8'];
  for (const site of sites) {
    const expect = site.kind === 'duplicate' ? 'One order on retry' : list.expect;
    const { url, proofKey } = settings({ ...list, expect, kind: site.kind, site: site.id });
    const read = (body) => async (location) => {
      assert.equal(location.href, site.url + 'ghost-user.txt');
      return { status: 200, body: Buffer.from(body) };
    };
    await assert.rejects(verifiedSite(url, proofKey, lookup, read('no')), /Verification failed/);
    const handler = await verifiedSite(
      url,
      proofKey,
      lookup,
      read(proof('public-demo/' + site.id, url.origin)),
    );
    assert.equal(typeof handler, 'function');
  }
});

test('the independently hosted notebook source can be repaired and verified', async () => {
  const read = (file) =>
    readFileSync(new URL('../../sites/notes/' + file, import.meta.url), 'utf8');
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  });
  try {
    const { summary } = await repair(browser, read('index.html'), read('app.js'));
    assert.deepEqual(
      summary.before.map((step) => step.actual),
      [1, 1, 2],
    );
    assert.equal([...summary.after, ...summary.phone].filter((row) => row.ok).length, 6);
  } finally {
    await browser.close();
  }
});
