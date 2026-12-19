import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';

const template = readFileSync(new URL('../ui/index.html', import.meta.url), 'utf8');
function save(path, text) {
  writeFileSync(path + '.tmp', text);
  renameSync(path + '.tmp', path);
}
export function publish(ledger, root) {
  const verification = ledger.get('tool:verify');
  const report = {
    memory: ledger.get('history'),
    config: ledger.get('config'),
    scan: ledger.get('tool:scout'),
    analyst: ledger.get('agent:analyst'),
    verification,
    trial: ledger.get('tool:trial')?.status === 'passed' ? null : ledger.get('tool:trial'),
    review: ledger.get('agent:reviewer')?.status,
    code: verification.digest ? readFileSync(join(root, 'candidate.js'), 'utf8') : null,
    explore: ledger.get('explore'),
    gate: ledger.get('gate'),
    events: ledger.events(),
  };
  const json = JSON.stringify(report, null, 2);
  save(join(root, 'report.json'), json);
  save(
    join(root, 'index.html'),
    template.replace('__DATA__', () => json.replaceAll('<', '\\u003c')),
  );
  return { status: 'reported' };
}
