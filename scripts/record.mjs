import { policies } from '../src/box-office.mjs';
import { parseArgs } from 'node:util';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { launch } from '../src/browser.mjs';
import { experiment } from '../src/experiments.mjs';
import { matrix, assess } from '../src/personas.mjs';
import { runPath } from '../src/boundary.mjs';
import { setTimeout as wait } from 'node:timers/promises';

const {
  values: { id },
} = parseArgs({ options: { id: { type: 'string' } } });
const root = runPath(id);
const read = (file) => readFileSync(file, 'utf8');
const candidate = read(root + '/candidate.js');
const { verification } = JSON.parse(read(root + '/report.json'));
if (
  verification.status !== 'verified' ||
  verification.source !== 'Tirion' ||
  createHash('sha256').update(candidate).digest('hex') !== verification.digest
)
  throw Error('Expected verified live candidate');
const duel = matrix().find((p) => p.id === 'duel-desktop');
const browser = await launch();
const recordings = { digest: verification.digest };
async function record(name, script) {
  const dir = mkdtempSync(root + '/frames-');
  const frames = [];
  async function capture(pages, service, execute) {
    let action;
    for (let i = 0; i < 30; i++) {
      const start = performance.now();
      if (i === 5) await Promise.all(pages.map((page) => page.focus('#buy')));
      if (i === 11) action = execute();
      if (i === 16) await action;
      frames.push({ at: i / 6, orders: structuredClone(service.orders) });
      await Promise.all(
        pages.map((page, index) =>
          page.screenshot({ type: 'jpeg', quality: 90, path: dir + '/' + index + '-' + i + '.jpg' }),
        ),
      );
      await wait(Math.max(0, 1000 / 6 - (performance.now() - start)));
    }
    return action;
  }
  try {
    const trace = await experiment(browser, duel, script, null, read('fixture/shop.html'), capture);
    const { status } = assess(duel, trace);
    if (status !== (name === 'original' ? 'oversold' : 'pass')) throw Error('Unexpected outcome');
    execFileSync('/usr/bin/ffmpeg', [
      '-loglevel',
      'error',
      '-y',
      '-framerate',
      '6',
      '-i',
      dir + '/0-%d.jpg',
      '-framerate',
      '6',
      '-i',
      dir + '/1-%d.jpg',
      '-filter_complex',
      'hstack=inputs=2',
      '-c:v',
      'libx264',
      '-crf',
      '19',
      '-threads',
      '2',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      'report/' + name + '.mp4',
    ]);
    const ledger = frames.filter(
      (row, i) => i === 0 || row.orders.length !== frames[i - 1].orders.length,
    );
    recordings[name] = { rules: policies(script), status, ledger, receipts: trace.receipts };
    console.log(name, status, ledger);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
try {
  await record('original', read('fixture/book.js'));
  await record('repaired', candidate);
  writeFileSync(
    'report/recordings.js',
    'export const recordings = ' + JSON.stringify(recordings, null, 2) + ';\n',
  );
} finally {
  await browser.close();
}
