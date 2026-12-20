import { start, report, shared, advise } from '../server/schedule.mjs';
import { PublicError } from '../server/network.mjs';
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (
    req.method !== 'POST' ||
    req.headers['content-type'] !== 'application/json' ||
    req.headers.origin !== 'https://' + req.headers.host
  )
    return res.status(403).end();
  if (!req.body || JSON.stringify(req.body).length > 3000) return res.status(400).end();
  const { action, options } = req.body;
  const key = req.body.key ?? req.cookies?.['__Host-ghost-watch'];
  try {
    if (action === 'advice')
      return res.status(200).json(await advise(key, req.body.advice, req.headers['x-relay-key']));
    if (action === 'sample') return res.status(200).json(await shared(key));
    const result = ['overnight', 'rehearsal'].includes(action)
      ? await start(options, action)
      : await report(key, action === 'stop');
    if (result.key) {
      res.setHeader(
        'Set-Cookie',
        '__Host-ghost-watch=' +
          result.key +
          '; Path=/; Max-Age=259200; Secure; SameSite=Strict; HttpOnly',
      );
    }
    res.status(200).json({ state: result.state, share: result.share });
  } catch (error) {
    if (!(error instanceof PublicError)) console.error('Watch failed', error.name, error.statusCode);
    res.status(400).json({
      message:
        error instanceof PublicError
          ? error.message
          : 'The scheduler could not complete the request. Check verification or retry later.',
    });
  }
}
