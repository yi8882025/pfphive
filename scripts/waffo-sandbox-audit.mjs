#!/usr/bin/env node
/** Read-only sandbox receipt audit; never reconciles or modifies balances.
 * Usage: node scripts/waffo-sandbox-audit.mjs --config FILE --receipt FILE --user ID --hooks ID,ID
 * Config and receipt are local secret files outside Git. Output contains identifiers and
 * payment states only: no credentials, checkout links, raw payloads or customer contact data.
 * Verified against the isolated cloud sandbox on 2026-10-06.
 */
import fs from 'node:fs';
import { createClient } from '@libsql/client';
import { WaffoPancake } from '@waffo/pancake-ts';
const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, v, i, all) => {
  if (i % 2 === 0) pairs.push([v.replace(/^--/, ''), all[i + 1]]);
  return pairs;
}, []));
let db;
try {
  if (!args.config || !args.receipt || !args.user || !args.hooks) throw new Error('Required: --config FILE --receipt FILE --user ID --hooks ID,ID');
  const cfg = JSON.parse(fs.readFileSync(args.config, 'utf8'));
  const receipt = JSON.parse(fs.readFileSync(args.receipt, 'utf8'));
  if (cfg.environment !== 'test' || receipt.purpose !== 'waffo-payment-acceptance' ||
      receipt.createdEmpty !== true || !receipt.databaseName?.startsWith('waffo-payment-sandbox-')) {
    throw new Error('Sandbox guard failed');
  }
  db = createClient({ url: receipt.url, authToken: receipt.authToken });
  const waffo = new WaffoPancake(cfg);
  const hooks = new Set(args.hooks.split(','));
  const response = await waffo.graphql.query({
    query: 'query($s:String!){webhookDeliveries(storeId:$s,limit:100){id storeWebhookId eventType eventId status httpStatus attemptCount createdAt}}',
    variables: { s: cfg.storeId },
  });
  if (response.errors || !response.data?.webhookDeliveries) throw new Error('Provider audit query failed');
  const report = { checkedAt: new Date().toISOString(), database: receipt.databaseName,
    deliveries: response.data.webhookDeliveries.filter(d => hooks.has(d.storeWebhookId)) };
  for (const [name, sql] of [
    ['orders', 'select order_no,status,product_id,amount,transaction_id from "order" where user_id=?'],
    ['credits', 'select order_no,credits,remaining_credits,status,expires_at from credit where user_id=?'],
    ['events', 'select order_no,event_id,outcome from payment_event where order_no in(select order_no from "order" where user_id=?)'],
    ['subscriptions', 'select subscription_no,status,current_period_start,current_period_end from subscription where user_id=?'],
  ]) report[name] = (await db.execute({ sql, args: [args.user] })).rows;
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  // Provider/transport exceptions can contain authorization material; do not dump them.
  console.error('Sandbox audit failed. Verify arguments, credentials, network and schema locally.');
  process.exitCode = 1;
} finally { db?.close(); }
