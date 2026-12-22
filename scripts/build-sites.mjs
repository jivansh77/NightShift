import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { upstream, revision } from '../field/adapters.mjs';
import { sites } from '../web/public/sites.js';
import { proof } from '../web/server/network.mjs';
import { rejectLink } from '../src/boundary.mjs';

rejectLink('runs');
mkdirSync('runs', { recursive: true });
const root = mkdtempSync('runs/sites-');

function todos(put) {
  for (const [file, bytes] of upstream()) {
    // The upstream learning sidebar fetches unrelated project metadata.
    if (file === '/node_modules/todomvc-common/base.js') continue;
    if (file === '/index.html') {
      const html = bytes
        .toString()
        .replace('<script src="node_modules/todomvc-common/base.js"></script>', '')
        .replaceAll('node_modules/', 'vendor/')
        .replace(
          '</body>',
          '<p style="text-align:center;font-size:13px"><a href="https://ghost-user-nightshift.vercel.app/?site=todo">Test with Ghost User</a> · <a href="/licenses.txt">Licenses</a></p></body>',
        );
      put('index.html', html);
    } else {
      put(file.slice(1).replace('node_modules/', 'vendor/'), bytes);
    }
  }
  const files = [
    'sites/todomvc-license.md',
    'node_modules/knockout/LICENSE',
    'node_modules/director/LICENSE',
    'node_modules/todomvc-common/license',
    'node_modules/todomvc-app-css/license',
  ];
  put(
    'licenses.txt',
    'https://github.com/tastejs/todomvc/tree/' +
      revision +
      '/examples/knockoutjs\n\n' +
      files.map((name) => name + '\n' + readFileSync(name, 'utf8')).join('\n\n'),
  );
}

for (const site of sites) {
  const folder = join(root, site.id);
  const put = (name, data) => {
    const path = join(folder, 'public', name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
  };
  if (site.id === 'todo') todos(put);
  else {
    for (const name of ['index.html', site.id === 'fern' ? 'plans.html' : 'app.js']) {
      put(name, readFileSync(join('sites', site.id, name)));
    }
  }
  put('ghost-user.txt', proof('public-demo/' + site.id, new URL(site.url).origin) + '\n');
  const config = {
    headers: [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
    ],
  };
  if (site.id === 'fern') config.rewrites = [{ source: '/plans', destination: '/plans.html' }];
  writeFileSync(join(folder, 'vercel.json'), JSON.stringify(config));
}
console.log(root);
