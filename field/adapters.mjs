import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

export const revision = 'ff43b02e59dfa604386bb382034b2cd07c2bcd8a';
const base = 'https://raw.githubusercontent.com/tastejs/todomvc/' + revision + '/examples/knockoutjs/';
const manifest = {
  'index.html': '6f152959d63c670e9d926a68e977f5bf4865d95fc40765f8072158dd6be56dbb',
  'js/app.js': 'fc01edc03a90a4e7569755bc3b8ab7b5015768980cdfebfaa4251f55c894a698',
};

export function upstream() {
  const assets = new Map();
  for (const [path, digest] of Object.entries(manifest)) {
    const body = execFileSync('/usr/bin/curl', [
      '-q',
      '--fail',
      '--silent',
      '--show-error',
      '--max-time',
      '30',
      base + path,
    ]);
    if (createHash('sha256').update(body).digest('hex') !== digest)
      throw Error('Unexpected TodoMVC file ' + path);
    assets.set('/' + path, body);
  }
  for (const file of [
    'todomvc-common/base.js',
    'todomvc-common/base.css',
    'todomvc-app-css/index.css',
    'knockout/build/output/knockout-latest.js',
    'director/build/director.js',
  ]) {
    const path = 'node_modules/' + file;
    assets.set('/' + path, readFileSync(path));
  }
  return assets;
}

function serve(origin, assets) {
  return (context) =>
    context.route('**/*', (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const path = url.pathname === '/' ? '/index.html' : url.pathname;
      const body = assets.get(path);
      if (!body || url.origin !== origin || request.method() !== 'GET') return route.abort();
      const types = { html: 'text/html', js: 'application/javascript', css: 'text/css' };
      return route.fulfill({ body, contentType: types[path.split('.').at(-1)] + '; charset=utf-8' });
    });
}

export function todoAdapter(assets) {
  const expected = ['Book venue', 'Send invites'];
  const origin = 'https://todo.test';
  return {
    expected,
    mount: serve(origin, assets),
    async open(page) {
      await page.goto(origin);
      await page.waitForFunction(() => localStorage.getItem('todos-knockoutjs') !== null);
    },
    async submit(page, id) {
      const title = expected[id === 'A' ? 0 : 1];
      const input = page.locator('.new-todo');
      await input.pressSequentially(title);
      await input.press('Enter');
      await page.waitForFunction(
        (value) =>
          JSON.parse(localStorage.getItem('todos-knockoutjs')).some((row) => row.title === value),
        title,
      );
    },
    stored: (page) =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem('todos-knockoutjs')).map((todo) => todo.title),
      ),
    read: (page) => page.locator('.todo-list li label').allTextContents(),
  };
}

export function cinemaAdapter() {
  const origin = 'https://ghost.test';
  const assets = new Map([
    ['/index.html', readFileSync('fixture/shop.html')],
    ['/book.js', readFileSync('fixture/book.js')],
    ['/kiosk.js', readFileSync('fixture/kiosk.js')],
  ]);
  const stored = (page) =>
    page.evaluate(() => JSON.parse(localStorage.getItem('orders') || '[]').map((order) => order.id));
  return {
    expected: ['A', 'B'],
    mount: serve(origin, assets),
    open: (page, id) => page.goto(origin + '/?qty=1&intent=' + id),
    submit: (page) => page.click('#buy'),
    stored,
    read: stored,
  };
}
