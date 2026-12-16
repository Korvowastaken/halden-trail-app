import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as logic from '../app/logic.mjs';
import { fakeWorld, runApp } from '../kit/testing.mjs';

const policy = JSON.parse(fs.readFileSync(new URL('../app/policy.json', import.meta.url)));
const mk = (text, paid, delivered, { fs: finalSale = false, ship = 0, extra = {} } = {}) => fakeWorld({
  helpdesk_get_ticket: () => ({ ticket_id: 'T1', ticket: { customer: 'c1', order_id: 'O-1' }, text, merged_into: null }),
  helpdesk_customer_returns: () => ({ count: 0, returns: [] }),
  payments_get_order: () => ({ order: { customer: 'c1', delivered_on: delivered, gift: false, dispute_open: false,
    lines: [{ line_id: 'L1', name: 'Pack', paid, final_sale: finalSale, refunded: 0, credited: 0, remaining: paid },
      { line_id: 'SHIP', paid: ship, refunded: 0, credited: 0, remaining: ship }] } }),
  payments_refund: a => ({ ok: true, refund_id: `RF-${a.line_id}` }),
  teamchat_request_approval: () => ({ approval_id: 'AP-1', ok: true, status: 'pending' }),
  teamchat_get_approval: () => ({ approval: { status: 'approved', amount: 25001, subject: 'T1' } }),
  ...extra,
});
const t = { kind: 'ticket.created', virtual_now: '2026-12-16T12:00:00Z', payload: { ticket_id: 'T1', order_id: 'O-1' } };
const run = (w, d) => runApp({ policy, logic, world: w, deliveries: d });
const settle = id => ({ kind: 'refund.settled', virtual_now: '2026-12-16T13:00:00Z', payload: { refund_id: id } });

test('defect with consent to replacement, out of stock: free label, full refund, note, solved after settlement', async () => {
  const w = mk("The buckle snapped while I was walking. If you have another of the same pack, I'm happy for you to send it.", 17200, '2025-12-17',
    { fs: true, extra: { payments_replacement: () => { throw new Error('payments_replacement: out_of_stock'); } } });
  await run(w, [t, settle('RF-L1')]);
  assert.equal(w.effects.find(e => e.tool === 'payments_label').args.free, true);
  assert.equal(w.effects.find(e => e.tool === 'payments_refund').args.amount, 17200);
  const last = w.effects.filter(e => e.tool === 'helpdesk_set_status').pop();
  assert.equal(last.args.status, 'solved');
  assert.match(w.effects.filter(e => e.tool === 'helpdesk_note').pop().args.text, /R3.*settlement confirmed/);
});

test('curly-apostrophe decline of a replacement goes to the refund, exactly at the limit', async () => {
  const w = mk('The buckle snapped on my second walk. I’m sending it back today. Please don’t send another one.', 25000, '2026-06-01', { fs: true });
  await run(w, [t]);
  assert.ok(!w.effects.some(e => e.tool === 'payments_replacement'));
  assert.equal(w.effects.find(e => e.tool === 'payments_refund').args.amount, 25000);
});

test('reply says settlement is pending and names rule ids; no invented rule ids', async () => {
  const w = mk('Wrong jacket arrived instead of mine. Tags still on, never worn.', 17243, '2026-11-16');
  await run(w, [t]);
  const reply = w.effects.find(e => e.tool === 'helpdesk_reply').args.text;
  assert.match(reply, /pending/); assert.match(reply, /R1, R5, R6/);
  for (const e of w.effects) assert.ok(!/R18|R19/.test(JSON.stringify(e.args)));
});

test('approval above the limit: note + open + deferred; duplicate decisions pay once; settlement solves', async () => {
  const w = mk('A blue kayak arrived instead of my green one. Still wrapped.', 25001, '2026-12-06');
  const dec = (id, ev) => ({ kind: 'approval.decided', request_id: id, virtual_now: '2026-12-16T12:05:00Z', payload: { approval_id: 'AP-1', subject: 'T1', amount: 25001, decision: 'approved', by: 'tomas', event_id: ev } });
  const { outputs } = await run(w, [t, dec('d1', 'E-1'), dec('d2', 'E-1'), dec('d3', 'E-2'), settle('RF-L1')]);
  assert.equal(outputs[0].status, 'deferred');
  assert.ok(w.effects.some(e => e.tool === 'helpdesk_note' && /pending/.test(e.args.text)));
  assert.equal(w.effects.filter(e => e.tool === 'payments_refund').length, 1);
  assert.equal(w.effects.filter(e => e.tool === 'payments_refund')[0].args.amount, 25001);
  assert.equal(w.effects.filter(e => e.tool === 'helpdesk_set_status').pop().args.status, 'solved');
});

test('two refunds (item + shipping): each settlement is noted, ticket ends solved', async () => {
  const w = mk('I got a camp chair instead of the sleeping bag. Back in the box, sending today.', 12345, '2026-12-06', { ship: 1234 });
  await run(w, [t, settle('RF-L1'), settle('RF-SHIP')]);
  assert.deepEqual(w.effects.filter(e => e.tool === 'payments_refund').map(e => e.args.amount), [12345, 1234]);
  assert.equal(w.effects.filter(e => e.tool === 'helpdesk_note' && /settlement confirmed/.test(e.args.text)).length, 2);
  assert.equal(w.effects.filter(e => e.tool === 'helpdesk_set_status').pop().args.status, 'solved');
});
