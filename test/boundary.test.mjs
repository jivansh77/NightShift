import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { symlinkSync, rmSync, mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { runPath, unfence } from '../src/boundary.mjs';

test('run names are single path components and cannot redirect into another directory', () => {
  for (const id of [
    undefined,
    '',
    'a'.repeat(65),
    '../runs',
    '/tmp',
    'a:b',
    'file:db',
    'a\\b',
    'a\n',
    'a?',
    'a%2fb',
  ])
    assert.throws(() => runPath(id));
  assert.equal(runPath('Night-1_A'), resolve('runs/Night-1_A'));
  mkdirSync('runs', { recursive: true });
  const id = randomUUID();
  const path = runPath(id);
  symlinkSync('..', path);
  try {
    assert.throws(() => runPath(id), /Symbolic link/);
  } finally {
    rmSync(path);
  }
});

test('unwrap complete model responses without trimming partial or unknown code fences', () => {
  for (const language of ['', 'json', 'JS', 'javascript']) {
    assert.equal(unfence('```' + language + '\r\n{}\n```'), '{}');
  }
  assert.equal(unfence('```json\n{}'), '```json\n{}');
  assert.equal(unfence('```html\n{}\n```'), '```html\n{}\n```');
  assert.equal(unfence('x' + ' '.repeat(200000) + 'y').length, 200002);
});
