import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Ledger } from '../src/ledger.mjs';

test('SIGKILL inside the survey resumes from the last saved job, without repeating a paid guest', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ghost-survey-'));
  const code = `
 import {Ledger} from './src/ledger.mjs';
 import {runCrew} from './src/workflow.mjs';
 const ledger=new Ledger(process.argv[1]);
 const stub=async()=>({status:'completed',summary:'ok'});
 try {
 await runCrew(ledger,{live:true,scout:stub,analyst:stub,engineer:stub,reviewer:stub,trial:stub,verify:stub,quality:stub,publish:stub,
 survey:async()=>{
  await ledger.once('guest:0',stub,{paid:true});
  const jobs=ledger.get('explore')?.jobs??0;
  ledger.set('explore',{jobs:jobs+1});
  if (!jobs) process.kill(process.pid,'SIGKILL');
  return {status:'completed'};
 }});
 } finally{ledger.close()}
 `;
  const attempt = () =>
    spawnSync(process.execPath, ['--input-type=module', '-e', code, dir], {
      timeout: 20000,
      encoding: 'utf8',
    });
  try {
    assert.equal(attempt().signal, 'SIGKILL');
    const resumed = attempt();
    assert.equal(resumed.status, 0, resumed.stderr);
    const l = new Ledger(dir);
    try {
      assert.equal(l.get('explore').jobs, 2);
      assert.equal(l.events().filter((e) => e.kind === 'started' && e.data.key === 'guest:0').length, 1);
      assert.equal(l.get('tool:survey').status, 'completed');
    } finally {
      l.close();
    }
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});
