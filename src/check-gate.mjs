import { runPath } from './boundary.mjs';
import { Ledger } from './ledger.mjs';
import { recordGate } from './approval.mjs';
import { publish } from './report.mjs';

const [, , id, sha] = process.argv;
if (!/^[a-f0-9]{40}$/.test(sha || '')) throw Error('Expected run ID and full commit SHA');
const root = runPath(id);
const ledger = new Ledger(root);
try {
  const gate = recordGate(ledger, sha);
  publish(ledger, root);
  ledger.exportLog();
  console.log(gate);
  if (gate.status !== 'passed') process.exitCode = 1;
} finally {
  ledger.close();
}
