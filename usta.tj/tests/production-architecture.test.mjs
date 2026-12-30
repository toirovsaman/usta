import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

test('payment migration contains every required order status', async () => {
  const sql = await readFile(new URL('supabase/migrations/202612300002_payments_auctions.sql', root), 'utf8');
  for (const status of ['pending','processing','paid','failed','cancelled','refunded']) {
    assert.match(sql, new RegExp(status));
  }
});

test('payment migration contains required financial tables', async () => {
  const sql = await readFile(new URL('supabase/migrations/202612300002_payments_auctions.sql', root), 'utf8');
  for (const table of [
    'payment_orders','payment_transactions','payment_webhook_events',
    'subscription_plans','user_subscriptions','auction_events',
    'auction_positions','auction_bids'
  ]) {
    assert.match(sql, new RegExp(`create table if not exists public\\.${table}`));
  }
});

test('public marketplace has no demo markers or fake auction content', async () => {
  const html = await readFile(new URL('index_(1).html', root), 'utf8');
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.doesNotMatch(html + market, /\bDEMO\b|DEMO MODE|TEST MODE|Fake (?:balance|listing|bid|payment)/i);
});

test('subscription amount is 10000 minor units', async () => {
  const sql = await readFile(new URL('supabase/migrations/202612300002_payments_auctions.sql', root), 'utf8');
  assert.match(sql, /values \('usta_3_month','USTA Subscription',10000,'TJS',90\)/);
});

test('payment activation RPC is not executable by public or authenticated users', async () => {
  const sql = await readFile(new URL('supabase/migrations/202612300002_payments_auctions.sql', root), 'utf8');
  assert.match(sql, /revoke execute on function public\.confirm_paid_order\(uuid\) from public/);
  assert.match(sql, /revoke execute on function public\.confirm_paid_order\(uuid\) from authenticated/);
});

test('auction settlement is ranked independently per position', async () => {
  const sql = await readFile(new URL('supabase/migrations/202612300002_payments_auctions.sql', root), 'utf8');
  assert.match(sql, /for v_position in 1\.\.v_event\.max_positions/);
  assert.match(sql, /b\.position=v_position/);
});
