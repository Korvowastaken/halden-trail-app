import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as logic from '../app/logic.mjs';
import { fakeWorld, runApp } from '../kit/testing.mjs';

const policy = JSON.parse(fs.readFileSync(new URL('../app/policy.json', import.meta.url)));
const noReader = async () => null; // the app must work from its own patterns when the reader is unsure
const mk = (text, paid, ship = 0, delivered = '2026-12-10') => fakeWorld({
  helpdesk_get_ticket: () => ({ ticket_id: 'T1', ticket: { customer: 'c1', order_id: 'O-1' }, text, merged_into: null }),
  helpdesk_customer_returns: () => ({ count: 0, returns: [] }),
  payments_get_order: () => ({ order_id: 'O-1', customer: 'c1', delivered_on: delivered, gift: false, dispute_open: false,
    lines: [{ line_id: 'L1', name: 'Green Ridge tent', paid, final_sale: false, refunded: 0, credited: 0, remaining: paid },
      { line_id: 'SHIP', paid: ship, refunded: 0, credited: 0, remaining: ship }] }),
});
const t = { kind: 'ticket.created', virtual_now: '2026-12-16T12:00:00Z', payload: { ticket_id: 'T1', order_id: 'O-1' } };
const run = (w, d) => runApp({ policy, logic, world: w, reader: noReader, deliveries: d });

test('wrong item, never worn: label and full refund once, no fee', async () => {
  const w = mk('I ordered a green tent but got a blue one. Never been worn, tags still on. Can I send it back?', 8400);
  const { outputs } = await run(w, [t, { ...t, request_id: 'again' }]);
  assert.deepEqual(outputs.map(o => o.status), ['handled', 'handled']);
  const refunds = w.effects.filter(e => e.tool === 'payments_refund');
  assert.equal(refunds.length, 1);
  assert.equal(refunds[0].args.amount, 8400);
  assert.equal(w.effects.filter(e => e.tool === 'payments_label').length, 1);
  assert.equal(w.effects.find(e => e.tool === 'payments_label').args.free, true);
});

test('wrong item refunds original shipping on its own line', async () => {
  const w = mk('I ordered green but got blue. It is still in the box.', 8400, 650);
  await run(w, [t]);
  const r = w.effects.filter(e => e.tool === 'payments_refund').map(e => [e.args.line_id, e.args.amount]);
  assert.deepEqual(r, [['L1', 8400], ['SHIP', 650]]);
});

test('exactly at the limit pays; one cent above asks approval with the ticket as subject', async () => {
  let w = mk('Wrong tent arrived instead of the one I ordered. Still in the box.', 25000);
  await run(w, [t]);
  assert.equal(w.effects.find(e => e.tool === 'payments_refund').args.amount, 25000);
  w = mk('Wrong tent arrived instead of the one I ordered. Still in the box.', 25001);
  const { outputs } = await run(w, [t, { ...t, request_id: 'x' }]);
  assert.deepEqual(outputs.map(o => o.status), ['deferred', 'deferred']);
  const reqs = w.effects.filter(e => e.tool === 'teamchat_request_approval');
  assert.equal(reqs.length, 1);
  assert.equal(reqs[0].args.amount, 25001);
  assert.equal(reqs[0].args.subject, 'T1');
  assert.ok(!w.effects.some(e => e.tool === 'payments_refund'));
});

test('day 30 is inside the standard window with no remedy named: refund by default', async () => {
  const w = mk('Please take back this tent, never used, still boxed.', 10000, 0, '2026-11-16');
  await run(w, [t]);
  assert.equal(w.effects.find(e => e.tool === 'payments_refund').args.amount, 9200);
});

test('day 31 offers credit or exchange only', async () => {
  const w = mk('Please take back this tent, never used, still boxed.', 10000, 0, '2026-11-14');
  await run(w, [t]);
  assert.ok(!w.effects.some(e => e.tool === 'payments_refund' || e.tool === 'payments_credit'));
  assert.ok(w.effects.some(e => e.tool === 'helpdesk_reply' && /credit/i.test(e.args.text)));
});
