// Local acceptance only. Preload into a local Next process, never production.
const fs = require('node:fs');
const original = globalThis.fetch;
if (
  process.env.BATCH2_LOCAL_MOCK !== 'true' ||
  !String(process.env.DATABASE_URL).startsWith(
    'file:/private/tmp/ghost-batch2-20261114/'
  )
)
  throw Error('Local SQLite mock only');
globalThis.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url.startsWith('https://api.resend.com/emails')) {
    const body = JSON.parse(init.body);
    fs.appendFileSync(process.env.BATCH2_MAIL_LOG, JSON.stringify(body) + '\n');
    return Response.json({ id: 'local-mock-email' });
  }
  if (
    /^https?:/.test(url) &&
    !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)
  )
    throw Error('External network blocked in local acceptance');
  return original(input, init);
};
