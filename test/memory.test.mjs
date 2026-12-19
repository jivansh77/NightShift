import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { remember, recall } from '../src/memory.mjs';
import { scheduled, variation } from '../src/campaign.mjs';
test('previous shifts change the next browser plan without displacing normal coverage', () => {
  const dir = mkdtempSync(join(tmpdir(), 'history-'));
  const file = join(dir, 'history.sqlite');
  try {
    assert.equal(recall(file).focus, null);
    const rows = [
      { family: 'race', ok: false },
      { family: 'price', ok: true },
    ];
    remember(file, 'one', rows);
    remember(file, 'one', rows);
    assert.equal(recall(file).runs, 1);
    const { focus } = recall(file);
    assert.equal(scheduled(0, focus).family, 'race');
    for (let n = 0; n < 4; n++) assert.deepEqual(scheduled(n + 1, focus), variation(n));
    for (let i = 0; i < 21; i++) remember(file, String(i), [{ family: 'price', ok: false }]);
    assert.equal(recall(file).runs, 20);
    assert.equal(recall(file).focus, 'price');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
