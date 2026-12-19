import { copyFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { rejectLink } from '../src/boundary.mjs';
const root = 'runs';
rejectLink(root);
mkdirSync(root, { recursive: true });
const dir = mkdtempSync(join(root, 'vercel-'));
function stage(file, to) {
  rejectLink(file);
  const dest = join(dir, to);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(file, dest);
}
const assets = [
  'index.html',
  'style.css',
  'app.js',
  'results.js',
  'ghost.svg',
  'sky.svg',
  'lab.html',
  'lab.css',
  'lab.js',
  'office.mjs',
  'simulation.js',
  'recordings.json',
  'impact.json',
  'original.mp4',
  'repaired.mp4',
  'space-grotesk.woff2',
  'dm-sans.woff2',
  'dm-sans-LICENSE.txt',
  'space-grotesk-LICENSE.txt',
];
const app = [
  'package.json',
  'package-lock.json',
  'vercel.json',
  'api/run.js',
  'server/connect.mjs',
  'server/runner.mjs',
  'server/fixtures.mjs',
  'server/network.mjs',
  'server/two-tabs.mjs',
  'public/index.html',
  'public/shift.js',
  'public/shift.css',
];
for (const file of assets)
  stage('report/' + file, 'public/' + (file === 'index.html' ? 'morning.html' : file));
for (const file of app) stage('web/' + file, file);
console.log(dir);
