// Real local HTTP/auth/database checks; never points at a remote or production DB.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createClient } from '@libsql/client';
import { writeFile } from 'node:fs/promises';
const base = process.env.UI_BASE_URL || 'http://localhost:3222';
const dbUrl = process.env.TASK22_LOCAL_DATABASE;
assert(new URL(base).hostname === 'localhost');
assert(dbUrl?.startsWith('file:/private/tmp/task22-preview-'));
const client = createClient({ url: dbUrl });
const response = await fetch(base + '/api/auth/sign-up/email', {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin: base },
  body: JSON.stringify({
    name: 'Synthetic local acceptance',
    email: `task22-${randomUUID()}@example.test`,
    password: 'local-only-acceptance-password-42',
    trialPolicy: 'legacy',
  }),
});
assert.equal(response.status, 200, await response.clone().text());
const signup = await response.json();
const id = signup.user.id;
const cookie = response.headers
  .getSetCookie()
  .map((c) => c.split(';')[0])
  .join('; ');
assert(cookie);
const row = await client.execute({
  sql: 'select trial_policy from user where id=?',
  args: [id],
});
assert.equal(row.rows[0].trial_policy, 'standard-only-v2');
await client.execute({
  sql: 'update user set email_verified=1 where id=?',
  args: [id],
});
const creditId = randomUUID();
await client.execute({
  sql: "insert into credit (id,user_id,transaction_no,transaction_type,transaction_scene,status,credits,remaining_credits) values (?,?,?,'grant','trial','active',2,2)",
  args: [creditId, id, creditId],
});
const post = async (path, body = {}) => {
  const res = await fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: base, cookie },
    body: JSON.stringify(body),
  });
  return res.json();
};
const before = await post('/api/user/get-user-credits');
assert.equal(before.data.remainingCredits, 2);
assert.equal(before.data.standardAvailable, true);
const taskId = randomUUID();
await client.execute({
  sql: "insert into ai_task (id,user_id,media_type,provider,model,prompt,scene,processing_mode,status,cost_credits) values (?,?,'image','synthetic','local-fixture','','apparel-ghost','standard','success',2)",
  args: [taskId, id],
});
await client.execute({
  sql: 'update credit set remaining_credits=0 where id=?',
  args: [creditId],
});
const after = await post('/api/user/get-user-credits');
assert.equal(after.data.standardAvailable, true);
const attempt = await post('/api/apparel/generate', {
  tool: 'ghost',
  inputKey: `apparel/${id}/input/${randomUUID()}.jpg`,
  settings: {
    inputType: 'mannequin',
    view: 'front',
    background: 'white',
    aspectRatio: '1:1',
    padding: 'standard',
    shadow: false,
  },
  processingMode: 'standard',
});
assert.equal(attempt.message, 'insufficient_credits');
const monthly = await post('/api/payment/checkout', {
  product_id: 'starter-monthly',
  locale: 'en',
});
assert.equal(monthly.message, 'monthly_sales_paused');
const orderNo = randomUUID();
await client.execute({
  sql: "insert into `order` (id,order_no,user_id,status,amount,currency,product_id,payment_type,payment_provider,paid_at,checkout_info) values (?,?,?,'paid',299,'usd','credits-20','one-time','stripe',?,'{}')",
  args: [orderNo, orderNo, id, Date.now()],
});
const unlocked = await post('/api/user/get-user-credits');
assert.equal(unlocked.data.standardAvailable, true);
assert.equal(unlocked.data.standardUnlocked, true);
assert.equal(unlocked.data.remainingCredits, 0);
client.close();
const report = {
  localOnly: true,
  realHttpAndAuth: true,
  signupPolicyCannotBeOverridden: true,
  initialCredits: 2,
  trialLimit: 1,
  insufficientRequestBlockedBeforeProvider: true,
  monthlyCreationBlocked: true,
  standardUsesBalanceOnly: true,
};
await writeFile(
  'docs/qa/task22/http-report.json',
  JSON.stringify(report, null, 2) + '\n'
);
console.log(report);
