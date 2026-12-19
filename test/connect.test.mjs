import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { probe, target, classify } from '../lab/connect.mjs';
import { launch } from '../src/browser.mjs';

test('app probes require explicit consent, a supported origin and one recognized rule', () => {
  for (const url of ['http://example.com', 'file:///etc/path', 'https://user:pass@store.test'])
    assert.throws(() => target(url, true));
  assert.throws(() => target('https://shop.test', false));
  assert.throws(() => classify('make the app faster'));
  assert.equal(classify('A customer should never be charged twice for the same booking.'), 'duplicate');
});

test('browser discovers list and booking controls, carries out controls, and reports duplicates', async () => {
  const server = createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(
      req.url === '/list'
        ? `<input><button>Add</button><ul></ul><script>
   const items=JSON.parse(localStorage.items||'[]');
   const show=()=>document.querySelector('ul').textContent=items.join(' ');
   document.querySelector('button').onclick=()=>{items.push(document.querySelector('input').value);localStorage.items=JSON.stringify(items);show()};show()
  </script>`
        : `<button onclick="localStorage.orders=JSON.stringify([...JSON.parse(localStorage.orders||'[]'),1])">Book</button>`,
    );
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const browser = await launch();
  try {
    const url = 'http://127.0.0.1:' + server.address().port;
    const opts = { authorized: true, settle: 20 };
    const list = await probe(browser, {
      ...opts,
      url: url + '/list',
      expect: 'Both tasks survive two tabs',
    });
    assert.deepEqual(
      list.rows.map((r) => r.ok),
      [false, false, true],
    );
    const shopping = await probe(browser, { ...opts, url, expect: 'never charge twice' });
    assert.deepEqual(
      shopping.rows.map((r) => r.status),
      ['pass', 'duplicate', 'duplicate'],
    );
  } finally {
    server.close();
    await browser.close();
  }
});
