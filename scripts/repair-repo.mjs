import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { repair } from '../web/server/fix.mjs';
const {
  values: { repo, publish },
} = parseArgs({ options: { repo: { type: 'string' }, publish: { type: 'boolean' } } });
if (!repo) throw Error('Pass --repo with the local checkout directory');
const cwd = resolve(repo);
const git = (...args) => execFileSync('/usr/bin/git', args, { cwd, encoding: 'utf8' });
const remote = git('remote', 'get-url', 'origin').trim();
const match = /^https:\/\/github\.com\/([\w-]+\/[\w.-]+?)(?:\.git)?$/.exec(remote);
if (!match) throw Error('Expected a GitHub HTTPS origin');
const name = match[1];
const base = git('rev-parse', 'HEAD').trim();
if (git('status', '--porcelain') || git('branch', '--show-current').trim() !== 'main')
  throw Error('Use a clean main branch');
if (!git('ls-tree', 'HEAD', 'app.js').startsWith('100644 blob'))
  throw Error('Expected app.js at project root');
const html = git('show', 'HEAD:index.html');
const source = git('show', 'HEAD:app.js');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  env: { PATH: '/usr/bin:/bin', LANG: 'en_US.UTF-8' },
  args: ['--proxy-server=http://127.0.0.1:1', '--proxy-bypass-list=<-loopback>'],
});
let result;
try {
  result = await repair(browser, html, source, console.log);
} finally {
  await browser.close();
}
const { candidate, summary } = result;
console.log(JSON.stringify(summary, null, 2));
if (publish) publishVerified();

function publishVerified() {
  const api = (method, path, payload) =>
    JSON.parse(
      execFileSync(
        '/usr/bin/gh',
        ['api', '--method', method, 'repos/' + name + path, ...(payload ? ['--input', '-'] : [])],
        { encoding: 'utf8', input: JSON.stringify(payload) },
      ),
    );
  const branch = 'ghost-user/save-' + base.slice(0, 10);
  if (api('GET', '/commits/main').sha !== base) throw Error('Main changed during verification');
  const [existing] = api(
    'GET',
    '/pulls?state=open&head=' + encodeURIComponent(name.split('/')[0] + ':' + branch),
  );
  if (existing) {
    if (
      existing.head.repo.full_name !== name ||
      existing.base.ref !== 'main' ||
      api('GET', '/contents/app.js?ref=' + existing.head.sha).sha !== expectedBlob()
    )
      throw Error('Existing PR differs');
    console.log(existing.html_url);
    return;
  }
  const file = api('GET', '/contents/app.js?ref=' + base);
  const heads = api('GET', '/git/matching-refs/heads/' + branch);
  const current = heads.find((h) => h.ref === 'refs/heads/' + branch);
  if (current && current.object.sha !== base) throw Error('Review branch already modified');
  if (!current) api('POST', '/git/refs', { ref: 'refs/heads/' + branch, sha: base });
  const pushed = api('PUT', '/contents/app.js', {
    branch,
    message: 'Refresh saved notes before appending a new entry',
    sha: file.sha,
    content: Buffer.from(candidate).toString('base64'),
  });
  if (pushed.content.sha !== expectedBlob())
    throw Error('Uploaded file does not match the verified edit');
  const body =
    'Two tabs opened the same list. Tab B overwrote the note saved by A. Refreshing B before it saved kept both notes. Refreshing A did not.\n\nThe change reads the latest saved list immediately before appending. This addresses sequential saves from stale tabs. Simultaneous writes still require an atomic store.\n\nGhost User reproduced the original loss twice and verified all three tab sequences on desktop and phone. The tested file has SHA-256 `' +
    summary.digest +
    '`.';
  console.log(
    api('POST', '/pulls', {
      title: 'Keep the first note when another tab saves',
      head: branch,
      base: 'main',
      body,
      draft: true,
    }).html_url,
  );
}
function expectedBlob() {
  return execFileSync('/usr/bin/git', ['hash-object', '--stdin'], {
    cwd,
    input: candidate,
    encoding: 'utf8',
  }).trim();
}
