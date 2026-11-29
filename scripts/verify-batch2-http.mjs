import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
const base = 'http://localhost:3314';
const email = `batch2-http-${Date.now()}@example.test`;
const password = 'Local-old-password-12345';
const post = (path, data, cookie = '') =>
  fetch(`${base}/api/auth/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: base, cookie },
    body: JSON.stringify(data),
    redirect: 'manual',
  });
const cookie = (r) =>
  r.headers
    .getSetCookie()
    .map((s) => s.split(';')[0])
    .join('; ');
const lastLink = async (needle) => {
  const mails = (await readFile('batch2-mail.jsonl', 'utf8'))
    .trim()
    .split('\n')
    .map(JSON.parse);
  const html = mails.filter((m) => m.to.includes(email)).at(-1)?.html || '';
  return [...html.matchAll(/href="([^"]+)"/g)]
    .map((m) => m[1].replaceAll('&amp;', '&'))
    .find((s) => s.includes(needle));
};
const signup = await post('sign-up/email', {
  email,
  password,
  name: 'Local HTTP acceptance',
});
assert.equal(signup.status, 200, await signup.clone().text());
const verify = await lastLink('/verify-email');
assert.ok(verify);
assert.equal(new URL(verify).origin, base);
const verification = await fetch(verify, { redirect: 'manual' });
assert.equal(verification.status, 302);
await post('sign-out', {}, cookie(verification));
const login = await post('sign-in/email', { email, password });
assert.equal(login.status, 200, await login.clone().text());
const oldCookie = cookie(login);
const request = await post('request-password-reset', {
  email,
  redirectTo: `${base}/reset-password`,
});
assert.equal(request.status, 200, await request.clone().text());
const missing = await post('request-password-reset', {
  email: `unknown-${Date.now()}@example.test`,
  redirectTo: `${base}/reset-password`,
});
assert.deepEqual(await request.json(), await missing.json());
const resetLink = await lastLink('/reset-password/');
assert.ok(resetLink);
assert.equal(new URL(resetLink).origin, base);
const redirect = await fetch(resetLink, { redirect: 'manual' });
assert.equal(redirect.status, 302);
const resetPage = new URL(redirect.headers.get('location'), base);
assert.equal(resetPage.pathname, '/reset-password');
const token = resetPage.searchParams.get('token');
assert.ok(token);
const reset = await post('reset-password', {
  token,
  newPassword: 'Local-new-password-12345',
});
assert.equal(reset.status, 200, await reset.clone().text());
assert.equal(
  await (
    await fetch(`${base}/api/auth/get-session`, {
      headers: { cookie: oldCookie },
    })
  ).json(),
  null
);
assert.equal(
  (await post('sign-in/email', { email, password: 'Local-new-password-12345' }))
    .status,
  200
);
assert.equal(
  (
    await post('reset-password', {
      token,
      newPassword: 'Local-reuse-password-12345',
    })
  ).status,
  400
);
const result = {
  base,
  signup: true,
  emailMock: true,
  verification: true,
  logout: true,
  resetFromLoggedLink: true,
  newPasswordLogin: true,
  oldSessionRevoked: true,
  reuseRejected: true,
  enumerationResponseIdentical: true,
};
await writeFile(
  'docs/site-upgrade/batch2-shots/http-flow.json',
  JSON.stringify(result, null, 2) + '\n'
);
console.log(result);
