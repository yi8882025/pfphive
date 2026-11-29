import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';

import { POST } from '../src/app/api/user/is-email-verified/route';
import { envConfigs } from '../src/config';
import { validatePublicUploads } from '../src/shared/lib/upload-limits';
import {
  issuePollCookie,
  pollCookie,
  pollVerified,
} from '../src/shared/lib/verification-poll';

test('public uploads decode allowed rasters and derive their storage types', async () => {
  for (const format of ['png', 'jpeg', 'webp'] as const) {
    const bytes = await sharp({
      create: { width: 4, height: 4, channels: 3, background: 'white' },
    })
      [format]()
      .toBuffer();
    const file = new File([new Uint8Array(bytes)], 'wrong.txt', {
      type: 'text/plain',
    });
    const [result] = (await validatePublicUploads([file]))!;
    assert.equal(result.ext, format === 'jpeg' ? 'jpg' : format);
    assert.equal(result.contentType, 'image/' + format);
    assert.deepEqual(result.body, bytes);
    assert.equal(
      await validatePublicUploads([
        new File([new Uint8Array(bytes.subarray(0, -4))], 'cut.png'),
      ]),
      null
    );
  }
});

test('mixed batches reject SVG, disguised HTML, and garbage', async () => {
  const png = await sharp({
    create: { width: 1, height: 1, channels: 3, background: 'white' },
  })
    .png()
    .toBuffer();
  for (const data of [
    '<svg xmlns="http://www.w3.org/2000/svg"/>',
    '<html></html>',
    'garbage',
  ]) {
    assert.equal(
      await validatePublicUploads([
        new File([new Uint8Array(png)], 'valid.png'),
        new File([data], 'fake.png', { type: 'image/png' }),
      ]),
      null
    );
  }
});

test('poll endpoint returns identical neutral responses without matching proof', async () => {
  const secret = envConfigs.auth_secret;
  envConfigs.auth_secret = 'unit-test-secret';
  try {
    const cookie = issuePollCookie(
      envConfigs.auth_secret,
      'owner@example.com',
      'owner'
    );
    for (const [index, token] of ['', cookie].entries()) {
      const res = await POST(
        new Request('http://localhost/api/user/is-email-verified', {
          method: 'POST',
          headers: {
            cookie: token ? pollCookie + '=' + token : '',
            'x-real-ip': 'test-' + index,
          },
          body: JSON.stringify({ email: 'other@example.com' }),
        })
      );
      assert.deepEqual(await res.json(), {
        code: 0,
        message: 'ok',
        data: { emailVerified: false },
      });
    }
  } finally {
    envConfigs.auth_secret = secret;
  }
});

test('only a matching session or pending account can report verification', async () => {
  const email = 'owner@example.com';
  const row = { id: 'owner', emailVerified: true };
  const token = issuePollCookie('secret', email, row.id);
  const poll = (cookie: string) =>
    pollVerified('secret', email, cookie, null, async () => row);
  assert.equal(await poll(token), true);
  assert.equal(await poll(token + 'x'), false);
  assert.equal(await poll(issuePollCookie('secret', email)), false);
  assert.equal(await poll(issuePollCookie('secret', email, 'old-id')), false);
  assert.equal(
    await pollVerified(
      'secret',
      email,
      undefined,
      { email, emailVerified: true },
      async () => undefined
    ),
    true
  );
});
