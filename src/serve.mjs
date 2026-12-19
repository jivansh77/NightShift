import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const id = process.argv[2];
if (!id || !/^[a-zA-Z0-9_-]{1,64}$/.test(id)) throw Error('Supply a run ID');
const types = {
  html: 'text/html',
  png: 'image/png',
  json: 'application/json',
  jsonl: 'application/x-ndjson',
  js: 'text/plain',
};
const root = join('runs', id);
readFileSync(join(root, 'index.html'));
createServer((req, res) => {
  const file = req.url === '/' ? 'index.html' : req.url.slice(1);
  if (
    /^(index\.html|report\.json|events\.jsonl|candidate\.js|(before|after|revised)-[a-z]+-(desktop|phone)(-B)?\.png)$/.test(
      file,
    )
  ) {
    try {
      const data = readFileSync(join(root, file));
      res.writeHead(200, {
        'content-type': types[file.split('.').at(-1)],
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
      });
      return res.end(data);
    } catch {}
  }
  res.writeHead(404).end();
}).listen(Number(process.env.PORT || 3000), '127.0.0.1', () => console.log('Report ready on localhost'));
