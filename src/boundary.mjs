import { resolve } from 'node:path';
import { lstatSync } from 'node:fs';

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';

export function rejectLink(path) {
  if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink())
    throw Error('Symbolic link in run storage');
}

export function runPath(id) {
  if (typeof id !== 'string' || !id.length || id.length > 64) throw Error('Invalid run ID');
  let name = '';
  for (const char of id) {
    const index = alphabet.indexOf(char);
    if (index < 0) throw Error('Invalid run ID character');
    name += alphabet[index];
  }
  const base = resolve('runs');
  const path = resolve(base, name);
  rejectLink(base);
  rejectLink(path);
  return path;
}

export function unfence(text) {
  const value = text.trim();
  const fence = '```';
  if (!value.startsWith(fence) || !value.endsWith(fence)) return value;
  const end = value.indexOf('\n');
  if (end < 0 || !['', 'js', 'javascript', 'json'].includes(value.slice(3, end).trim().toLowerCase()))
    return value;
  return value.slice(end + 1, -3).trim();
}
