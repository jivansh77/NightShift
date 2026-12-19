import { recall, remember } from './memory.mjs';
import { recordGate } from './approval.mjs';
import { runPath } from './boundary.mjs';
import { parseArgs } from 'node:util';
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
    'report/office.mjs',
    ...globSync('src/*.mjs'),
    ...globSync('fixture/*'),
    'ui/index.html',
  ].sort((left, right) => left.localeCompare(right, 'en'));
  for (const file of files) {
    hash.update(readFileSync(file));
  }
  return hash.digest('hex');
}

const {
  values: { id, live, minutes, 'pause-before': pauseBefore, 'candidate-sha': candidateSha },
} = parseArgs({
  options: {
    id: { type: 'string' },
    live: { type: 'boolean', default: false },
    minutes: { type: 'string', default: '0' },
    'pause-before': { type: 'string' },
    'candidate-sha': { type: 'string' },
  },
});

const parsedMinutes = Number(minutes);
if (!Number.isFinite(parsedMinutes) || parsedMinutes < 0 || parsedMinutes > 720) {
  throw new Error('Invalid minutes');
}

if (candidateSha !== undefined && !/^[0-9a-f]{40}$/.test(candidateSha))
  throw Error('Expected full candidate SHA');
const root = runPath(id);
const ledger = new Ledger(root);
const currentDigest = computeDigest();
const config = { id, minutes: parsedMinutes, live, digest: currentDigest, candidateSha };

const existingConfig = ledger.get('config');
if (existingConfig) {
  if (JSON.stringify(existingConfig) !== JSON.stringify(config)) {
    throw new Error('Drift detected');
  }
} else {
  ledger.event('opened', config);
  ledger.set('config', config);
}

const memoryPath = 'runs/' + (live ? 'live' : 'offline') + '-history.sqlite';
const memory = await ledger.once('history', () => recall(memoryPath));
const script = readFileSync('fixture/book.js', 'utf8');

try {
  await runCrew(ledger, {
    live,
    ...specialists(ledger, root, live),
    scout: () => runSuite(ledger, root, 'before', script),
    trial: () => trial(ledger, root, live, script),
    verify: () => verify(ledger, root, live, script),
    survey: () => campaign(ledger, root, parsedMinutes, live),
    quality: () => recordGate(ledger, candidateSha),
    publish: () => publish(ledger, root),
    checkpoint: async (cp) => {
      console.log('Next', cp.nextNodeIds);
      if (pauseBefore && cp.nextNodeIds.includes(pauseBefore)) {
        console.log('READY');
        await new Promise(() => setInterval(() => {}, 1000)); // Wait forever
      }
    },
  });
  await ledger.once('remember', () => {
    remember(memoryPath, id, ledger.get('tool:scout').rows);
    return { status: 'saved', previousRuns: memory.runs };
  });
  await publish(ledger, root);
  const gate = ledger.get('gate');
  if (candidateSha && gate?.status !== 'passed') {
    console.error('Candidate blocked', gate?.reason);
    process.exitCode = 1;
  }
} finally {
  ledger.exportLog();
  ledger.close();
}
