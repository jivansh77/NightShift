import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { globSync } from 'node:fs';
import { Ledger } from './ledger.mjs';
import { runCrew } from './workflow.mjs';
import { specialists } from './specialists.mjs';
import { runSuite } from './suite.mjs';
import { trial, verify } from './verify.mjs';
import { campaign } from './campaign.mjs';
import { publish } from './report.mjs';

function computeDigest() {
  const hash = createHash('sha256');
  const files = [
    'package-lock.json',
    ...globSync('src/*.mjs'),
    ...globSync('fixture/*'),
    'ui/index.html',
  ].sort();
  for (const file of files) {
    hash.update(readFileSync(file));
  }
  return hash.digest('hex');
}

const {
  values: { id, live, minutes, 'pause-before': pauseBefore },
} = parseArgs({
  options: {
    id: { type: 'string' },
    live: { type: 'boolean', default: false },
    minutes: { type: 'string', default: '0' },
    'pause-before': { type: 'string' },
  },
});

if (!id || !/^[a-zA-Z0-9_-]{1,64}$/.test(id)) {
  throw new Error('Invalid or missing id');
}

const parsedMinutes = Number(minutes);
if (!Number.isFinite(parsedMinutes) || parsedMinutes < 0 || parsedMinutes > 720) {
  throw new Error('Invalid minutes');
}

const root = resolve('runs', id);
const ledger = new Ledger(root);
const currentDigest = computeDigest();
const config = { id, minutes: parsedMinutes, live, digest: currentDigest };

const existingConfig = ledger.get('config');
if (existingConfig) {
  if (JSON.stringify(existingConfig) !== JSON.stringify(config)) {
    throw new Error('Drift detected');
  }
} else {
  ledger.event('opened', config);
  ledger.set('config', config);
}

const script = readFileSync('fixture/book.js', 'utf8');

try {
  await runCrew(ledger, {
    live,
    ...specialists(ledger, root, live),
    scout: () => runSuite(ledger, root, 'before', script),
    trial: () => trial(ledger, root, live, script),
    verify: () => verify(ledger, root, live, script),
    survey: () => campaign(ledger, root, parsedMinutes, live),
    publish: () => publish(ledger, root),
    checkpoint: async (cp) => {
      console.log('Next', cp.nextNodeIds);
      if (pauseBefore && cp.nextNodeIds.includes(pauseBefore)) {
        console.log('READY');
        await new Promise(() => setInterval(() => {}, 1000)); // Wait forever
      }
    },
  });
  await publish(ledger, root); // Re-publish after complete
} finally {
  ledger.exportLog();
  ledger.close();
}
