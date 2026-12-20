import { resolve4 } from 'node:dns/promises';
import { request } from 'node:https';
import { createHash } from 'node:crypto';
import ipaddr from 'ipaddr.js';
export class PublicError extends Error {}
export function publicURL(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new PublicError('Enter a complete staging URL starting with https://.');
  }
  if (
    url.protocol !== 'https:' ||
    url.port ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.href.length > 500 ||
    !url.hostname.includes('.') ||
    url.hostname.endsWith('.') ||
    ipaddr.isValid(url.hostname) ||
    !/^[-a-z0-9.]+$/.test(url.hostname)
  )
    throw new PublicError(
      'Use a public HTTPS hostname without a custom port, credentials, query or fragment. Localhost requires the CLI.',
    );
  return url;
}
export function publicAddress(ip) {
  const address = ipaddr.parse(ip);
  if (address.kind() !== 'ipv4' || address.range() !== 'unicast' || address.octets[0] === 0)
    throw new PublicError('Use a public staging domain.');
  return address.toString();
}
function read(url, address, { method = 'GET', body, type, limit = 2000000 } = {}) {
  return new Promise((resolve, reject) => {
    const headers = {
      host: url.hostname,
      'accept-encoding': 'identity',
      'user-agent': 'GhostUser/1.0 staging check',
    };
    if (type) headers['content-type'] = type;
    const req = request(
      {
        hostname: publicAddress(address),
        servername: url.hostname,
        port: 443,
        path: url.pathname + url.search,
        agent: false,
        method,
        headers,
        signal: AbortSignal.timeout(6500),
      },
      (res) => {
        let size = 0;
        const chunks = [];
        res.on('data', (chunk) => {
          size += chunk.length;
          if (size > limit) res.destroy(Error('Response exceeds limit'));
          else chunks.push(chunk);
        });
        res.on('error', reject);
        res.on('end', () =>
          resolve({ status: res.statusCode, body: Buffer.concat(chunks), headers: res.headers }),
        );
      },
    );
    req.on('error', reject);
    req.end(body);
  });
}
export function proof(secret, origin) {
  return (
    'ghost-user-v1 ' +
    createHash('sha256')
      .update(origin + '\n' + secret)
      .digest('hex')
  );
}
async function verifyHost(url, secret, lookup, get) {
  const addresses = await lookup(url.hostname);
  if (!addresses.length) throw new PublicError('The staging host has no public IPv4 address.');
  const [ip] = addresses.map(publicAddress);
  const file = await get(new URL('/ghost-user.txt', url), ip, { limit: 512 });
  if (file.status !== 200 || file.body.toString().trim() !== proof(secret, url.origin))
    throw new PublicError(
      'Verification failed. Publish the file at ' + url.origin + '/ghost-user.txt and try again.',
    );
  return ip;
}
export async function staticApp(url, secret) {
  const ip = await verifyHost(url, secret, resolve4, read);
  const files = await Promise.all(
    [url, new URL('app.js', url)].map((resource) => read(resource, ip, { limit: 150000 })),
  );
  if (files.some((file) => file.status !== 200 || file.headers['content-encoding']))
    throw new PublicError('Expected a plain HTML page and adjacent app.js.');
  const [html, source] = files.map((file) => file.body.toString());
  return { html, source };
}
export async function verifiedSite(url, secret, lookup = resolve4, get = read) {
  const ip = await verifyHost(url, secret, lookup, get);
  let available = 12000000,
    requests = 100;
  return async (route) => {
    const req = route.request();
    const dest = new URL(req.url());
    const method = req.method();
    const body = req.postDataBuffer();
    if (
      dest.origin !== url.origin ||
      dest.username ||
      dest.password ||
      !['GET', 'HEAD', 'POST'].includes(method) ||
      --requests < 0 ||
      available <= 0 ||
      body?.length > 32000 ||
      dest.href.length > 2048
    )
      return route.abort();
    const result = await get(dest, ip, { method, body, type: req.headers()['content-type'] });
    available -= result.body.length;
    if (available < 0 || (result.status >= 300 && result.status < 400)) return route.abort();
    const headers = {};
    for (const key of [
      'content-type',
      'content-encoding',
      'content-security-policy',
      'x-content-type-options',
    ]) {
      if (typeof result.headers[key] === 'string') headers[key] = result.headers[key];
    }
    return route.fulfill({ status: result.status, headers, body: result.body });
  };
}
