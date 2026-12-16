import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as logic from '../app/logic.mjs';
import { fakeWorld, runApp } from '../kit/testing.mjs';

const policy = JSON.parse(fs.readFileSync(new URL('../app/policy.json', import.meta.url)));
const mk = (paid, delivered = '2026-12-01') => ({
  order: { order_id: 'O-1', customer: 'c1', delivered_on: delivered, lines: [{ line_id: 'L1', sku: 'S', name: 'Tent', paid, list_price: paid, refunded: 0, remaining: paid }] },
});
const world = (paid, delivered) => fakeWorld({
  helpdesk_get_ticket: () => ({ ticket_id: 'T1', ticket: { customer: 'c1' }, text: 'return my tent', merged_into: null }),
  helpdesk_customer_returns: () => ({ count: 0, returns: [] }),
  payments_get_order: () => mk(paid, delivered),
});
const reader = async () => ({ condition: 'unused', remedy: 'refund', item_sent_back: 'sent' });
const run = (w, deliveries) => runApp({ policy, logic, world: w, reader, deliveries });
const t = { kind: 'ticket.created', virtual_now: '2026-12-16T10:00:00Z', payload: { ticket_id: 'T1', order_id: 'O-1' } };

test('refund minus label fee, once across re-sends', async () => {
  const w = world(10000);
  const { outputs } = await run(w, [t, { ...t, request_id: 'again' }]);
  const refunds = w.effects.filter(e => e.tool === 'payments_refund');
  assert.equal(refunds.length, 1);
  assert.equal(refunds[0].args.amount, 9200);
  assert.equal(outputs[0].status, 'handled');
});

test('exactly at limit pays, one cent above asks approval', async () => {
  let w = world(25000);
  await run(w, [t]);
  assert.equal(w.effects.find(e => e.tool === 'payments_refund').args.amount, 24200);
  w = world(25001);
  const { outputs } = await run(w, [t]);
  assert.equal(outputs[0].status, 'deferred');
  assert.ok(w.effects.some(e => e.tool === 'teamchat_request_approval'));
  assert.ok(!w.effects.some(e => e.tool === 'payments_refund'));
});

test('late return day 61 declined, day 60 asks for credit/exchange choice', async () => {
  let w = world(10000, '2026-10-16'); // day 61
  await run(w, [t]);
  assert.ok(w.effects.some(e => e.tool === 'helpdesk_reply' && /R2/.test(e.args.text)));
  assert.ok(!w.effects.some(e => e.tool === 'payments_refund'));
});

test('unknown kind rejected, schedule handled', async () => {
  const { outputs } = await run(world(100), [{ kind: 'foo.bar', payload: {} }, { kind: 'schedule.x', payload: { job: 'x' } }]);
  assert.equal(outputs[0].status, 'rejected');
  assert.equal(outputs[1].status, 'handled');
});
