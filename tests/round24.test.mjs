import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as logic from '../app/logic.mjs';
import { fakeWorld, runApp } from '../kit/testing.mjs';

const policy = JSON.parse(fs.readFileSync(new URL('../app/policy.json', import.meta.url)));
const t = { kind: 'ticket.created', virtual_now: '2026-12-10T12:00:00+01:00', payload: { ticket_id: 'T1', order_id: 'O-1' } };
const L = (id, paid) => ({ line_id: id, sku: id, name: id, paid, final_sale: false, refunded: 0, credited: 0, remaining: paid });
const mk = (text, lines) => fakeWorld({
  helpdesk_get_ticket: () => ({ ticket_id: 'T1', ticket: { customer: 'C-1', order_id: 'O-1', status: 'open' }, text, replies: 0, merged_into: null }),
  helpdesk_customer_returns: () => ({ count: 0, returns: [] }),
  payments_get_order: () => ({ order: { order_id: 'O-1', customer: 'C-1', delivered_on: '2026-12-01', gift: false, dispute_open: false, lines } }),
  payments_refund: a => ({ ok: true, refund_id: `RF-${a.line_id}` }),
  payments_credit: a => ({ ok: true, credit_id: `CR-${a.line_id}` }),
});

test('reader says wrong_item for "I bought the wrong size": the label fee still applies (R5)', async () => {
  const w = mk("I bought the wrong size boots. Never worn, tags still on. Sending them back today.", [L('L1', 10000)]);
  await runApp({ policy, logic, world: w, deliveries: [t], reader: async () => ({ reason: 'wrong_item', condition: 'unused' }) });
  assert.deepEqual(w.effects.filter(e => e.tool === 'payments_refund').map(e => e.args.amount), [9200]);
});

test('seller error with a credit request and paid shipping: credit the item, refund the shipping, no handoff', async () => {
  const w = mk("My order was for the blue fleece, but you sent me a red one. Tags still on. I'd like store credit.", [L('L1', 10000), L('SHIP', 1250)]);
  await runApp({ policy, logic, world: w, deliveries: [t] });
  assert.deepEqual(w.effects.filter(e => e.tool === 'payments_credit').map(e => e.args.amount), [10000]);
  assert.deepEqual(w.effects.filter(e => e.tool === 'payments_refund').map(e => [e.args.line_id, e.args.amount]), [['SHIP', 1250]]);
  assert.equal(w.effects.filter(e => e.tool === 'helpdesk_set_status').pop().args.status, 'solved');
});
