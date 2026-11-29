import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { transferClient } from '../src/shared/lib/phone-transfer/http';
import { PhoneTransferStore, TransferError, TRANSFER_TTL, MAX_TRANSFER_BYTES } from '../src/shared/lib/phone-transfer/store';
async function fixture(run: (s: PhoneTransferStore, root: string, advance: () => void) => Promise<void>) {
  const root = await mkdtemp(join(tmpdir(), 'phone-transfer-test-')); let now = Date.now();
  try { await run(new PhoneTransferStore(root, () => now), root, () => { now += TRANSFER_TTL + 1; }); }
  finally { await rm(root, { recursive: true, force: true }); }
}
const code = (expected: string) => (e: unknown) => e instanceof TransferError && e.code === expected;
test('separate capabilities prevent reading from a QR or uploading with the desktop token', () => fixture(async s => {
  const a = await s.create('a'), b = await s.create('b');
  await assert.rejects(s.download(a.id, a.uploadToken), code('invalid_token'));
  await assert.rejects(s.upload(a.id, a.readToken, Buffer.from('image')), code('invalid_token'));
  await assert.rejects(s.status(a.id, b.readToken), code('invalid_token'));
  await assert.rejects(s.upload('../../escape', a.uploadToken, Buffer.from('image')), code('expired'));
}));
test('one upload, retriable read, explicit acknowledgement deletes the temporary photo', () => fixture(async (s, root) => {
  const a = await s.create('a');
  await s.upload(a.id, a.uploadToken, Buffer.from('photo'));
  assert.equal((await s.status(a.id, a.readToken)).state, 'ready');
  assert.equal((await s.download(a.id, a.readToken)).toString(), 'photo');
  assert.equal((await s.download(a.id, a.readToken)).toString(), 'photo');
  await assert.rejects(s.upload(a.id, a.uploadToken, Buffer.from('replace')), code('already_sent'));
  await s.finish(a.id, a.readToken); await s.finish(a.id, a.readToken);
  assert.equal((await s.status(a.id, a.uploadToken)).state, 'received');
  await assert.rejects(readFile(join(root, a.id, 'photo.jpg')), { code: 'ENOENT' });
  await assert.rejects(s.download(a.id, a.readToken), code('not_ready'));
}));
test('concurrent uploads cannot overwrite each other', () => fixture(async s => {
  const a = await s.create('a');
  const results = await Promise.allSettled([s.upload(a.id, a.uploadToken, Buffer.from('a')), s.upload(a.id, a.uploadToken, Buffer.from('b'))]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  assert.ok(['a','b'].includes((await s.download(a.id, a.readToken)).toString()));
}));
test('cancel revokes both capabilities and removes the stored image', () => fixture(async (s, root) => {
  const a = await s.create('a'); await s.upload(a.id, a.uploadToken, Buffer.from('photo')); await s.finish(a.id, a.readToken, true);
  await assert.rejects(s.status(a.id, a.uploadToken), code('expired'));
  await assert.rejects(s.download(a.id, a.readToken), code('expired'));
  await assert.rejects(readFile(join(root, a.id, 'photo.jpg')), { code: 'ENOENT' });
}));
test('expiry rejects tokens and prunes abandoned images', () => fixture(async (s, root, advance) => {
  const a = await s.create('a'); await s.upload(a.id, a.uploadToken, Buffer.from('photo')); advance(); await s.prune();
  await assert.rejects(s.status(a.id, a.readToken), code('expired')); assert.deepEqual(await readdir(root), []);
}));
test('per-creator capacity and photo size are bounded, while cancellation frees a slot', () => fixture(async s => {
  const sessions = []; for (let i = 0; i < 5; i++) sessions.push(await s.create('same'));
  await assert.rejects(s.create('same'), code('capacity'));
  await assert.rejects(s.upload(sessions[0].id, sessions[0].uploadToken, Buffer.alloc(MAX_TRANSFER_BYTES + 1)), code('upload_size'));
  await s.finish(sessions[0].id, sessions[0].readToken, true); await s.create('same');
}));
test('a second store on the same host can complete an existing transfer', () => fixture(async (s, root) => {
  const a = await s.create('a'); const worker = new PhoneTransferStore(root);
  await worker.upload(a.id, a.uploadToken, Buffer.from('photo')); assert.equal((await s.download(a.id, a.readToken)).toString(), 'photo');
  const metadata = await readFile(join(root, a.id, 'session.json'), 'utf8'); assert.ok(!metadata.includes(a.readToken)); assert.ok(!metadata.includes(a.uploadToken));
}));

test('batch stays pending until all photos arrive, then downloads preserve selection order', () => fixture(async (s, root) => {
  const a = await s.create('batch');
  await s.upload(a.id, a.uploadToken, Buffer.from('second'), 1, 3);
  assert.equal((await s.status(a.id, a.readToken)).state, 'waiting');
  assert.equal((await s.status(a.id, a.readToken)).uploaded, 1);
  await assert.rejects(s.download(a.id, a.readToken), code('not_ready'));
  await s.upload(a.id, a.uploadToken, Buffer.from('first'), 0, 3);
  await s.upload(a.id, a.uploadToken, Buffer.from('third'), 2, 3);
  assert.equal((await s.status(a.id, a.readToken)).state, 'ready');
  assert.deepEqual(await Promise.all([0,1,2].map(async i => (await s.download(a.id, a.readToken, i)).toString())), ['first','second','third']);
  await s.finish(a.id, a.readToken);
  assert.deepEqual((await readdir(join(root, a.id))).sort(), ['session.json']);
}));
test('batch retry is idempotent and cannot replace a slot or change total', () => fixture(async s => {
  const a = await s.create('batch');
  await s.upload(a.id, a.uploadToken, Buffer.from('first'), 0, 2);
  await s.upload(a.id, a.uploadToken, Buffer.from('first'), 0, 2);
  assert.equal((await s.status(a.id, a.readToken)).uploaded, 1);
  await assert.rejects(s.upload(a.id, a.uploadToken, Buffer.from('changed'), 0, 2), code('already_sent'));
  await assert.rejects(s.upload(a.id, a.uploadToken, Buffer.from('extra'), 1, 3), code('batch_mismatch'));
  await s.upload(a.id, a.uploadToken, Buffer.from('second'), 1, 2);
  await s.upload(a.id, a.uploadToken, Buffer.from('second'), 1, 2);
  await s.finish(a.id, a.readToken);
  await s.upload(a.id, a.uploadToken, Buffer.from('second'), 1, 2);
  assert.equal((await s.status(a.id, a.readToken)).state, 'received');
}));
test('QR respects remaining queue capacity and rejects invalid slot indexes', () => fixture(async s => {
  const a = await s.create('batch', 2);
  await assert.rejects(s.upload(a.id, a.uploadToken, Buffer.from('x'), 0, 3), code('too_many'));
  await assert.rejects(s.upload(a.id, a.uploadToken, Buffer.from('x'), -1, 2), code('too_many'));
  await assert.rejects(s.upload(a.id, a.uploadToken, Buffer.from('x'), 2, 2), code('too_many'));
  await assert.rejects(s.create('batch', 11), code('too_many'));
  assert.equal((await s.status(a.id, a.readToken)).uploaded, 0);
}));
test('cancelling a partial batch removes every received photo', () => fixture(async (s, root) => {
  const a = await s.create('batch');
  await s.upload(a.id, a.uploadToken, Buffer.from('a'), 0, 3);
  await s.upload(a.id, a.uploadToken, Buffer.from('b'), 1, 3);
  await s.finish(a.id, a.readToken, true);
  assert.deepEqual((await readdir(join(root,a.id))).sort(), ['session.json']);
  await assert.rejects(s.upload(a.id, a.uploadToken, Buffer.from('c'), 2, 3), code('expired'));
}));
test('a shared byte budget limits stored photos across all sessions', async () => {
  const root = await mkdtemp(join(tmpdir(), 'phone-transfer-test-'));
  try {
    const s = new PhoneTransferStore(root, undefined, 10);
    const a = await s.create('a'), b = await s.create('b');
    await s.upload(a.id, a.uploadToken, Buffer.from('123456'));
    await assert.rejects(s.upload(b.id, b.uploadToken, Buffer.from('123456')), code('capacity'));
    await s.finish(a.id, a.readToken);
    await s.upload(b.id, b.uploadToken, Buffer.from('123456'));
  } finally { await rm(root, { recursive: true, force: true }); }
});
test('only the phone can reset an unfinished batch, which removes its photos', () => fixture(async (s, root) => {
  const a = await s.create('a', 3);
  await s.upload(a.id, a.uploadToken, Buffer.from('one'), 0, 3);
  await assert.rejects(s.reset(a.id, a.readToken), code('invalid_token'));
  await s.reset(a.id, a.uploadToken);
  assert.deepEqual((await readdir(join(root, a.id))).filter(f => f.startsWith('photo')), []);
  await s.upload(a.id, a.uploadToken, Buffer.from('x'), 0, 1);
  await assert.rejects(s.reset(a.id, a.uploadToken), code('already_sent'));
}));
test('status reports the remaining time from the server clock', () => fixture(async s => {
  const a = await s.create('a');
  const status = await s.status(a.id, a.readToken);
  assert.equal(status.expiresIn, TRANSFER_TTL);
}));
test('addresses in one IPv6 /64 count as one visitor', () => {
  const key = (ip: string) => transferClient(new Request('http://x/', { headers: { 'x-real-ip': ip } }));
  assert.equal(key('2001:db8:1:2::1'), key('2001:db8:1:2:ffff:0:0:9'));
  assert.notEqual(key('2001:db8:1:2::1'), key('2001:db8:1:3::1'));
  assert.equal(key('::ffff:203.0.113.5'), '203.0.113.5');
  assert.equal(key('203.0.113.5'), '203.0.113.5');
});
test('the phone reports connection and progress; only the upload token can', () => fixture(async s => {
  const a = await s.create('a', 3);
  assert.deepEqual([(await s.status(a.id, a.readToken)).connected, (await s.status(a.id, a.readToken)).percent], [false, 0]);
  await assert.rejects(s.report(a.id, a.readToken, 10), code('invalid_token'));
  await s.report(a.id, a.uploadToken, 0);
  assert.equal((await s.status(a.id, a.readToken)).connected, true);
  await s.report(a.id, a.uploadToken, 150);
  assert.equal((await s.status(a.id, a.readToken)).percent, 99);
  for (let i = 0; i < 3; i++) await s.upload(a.id, a.uploadToken, Buffer.from('p' + i), i, 3);
  assert.equal((await s.status(a.id, a.readToken)).percent, 100);
  await s.report(a.id, a.uploadToken, 5);
  assert.equal((await s.status(a.id, a.readToken)).percent, 100);
}));
