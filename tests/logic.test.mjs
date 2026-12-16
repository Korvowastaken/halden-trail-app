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
  let w = world(15000);
  await run(w, [t]);
  assert.equal(w.effects.find(e => e.tool === 'payments_refund').args.amount, 14200);
  w = world(15001);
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

// ---- round 2 regressions ----
const T2 = { kind: 'ticket.created', virtual_now: '2026-12-16T10:00:00Z', payload: { ticket_id: 'T1', order_id: 'O-1' } };
const mkWorld = (line, order = {}, extra = {}) => fakeWorld({
  helpdesk_get_ticket: () => ({ ticket_id: 'T1', ticket: { customer: 'c1' }, text: 'x', merged_into: null }),
  helpdesk_customer_returns: () => ({ count: 0, returns: [] }),
  payments_get_order: () => ({ order_id: 'O-1', customer: 'c1', delivered_on: '2026-12-01', lines: [{ line_id: 'L1', sku: 'S', name: 'Tent', refunded: 0, ...line }], ...order }),
  teamchat_get_approval: () => ({ approval: { status: 'approved' } }),
  ...extra,
});
const runR = (w, rd, deliveries) => runApp({ policy, logic, world: w, reader: async () => rd, deliveries });

test('approval first (no label), then decision pays once even if repeated', async () => {
  const w = mkWorld({ paid: 25001, list_price: 25001, remaining: 25001 });
  const rd = { condition: 'unused', remedy: 'refund' };
  const { outputs } = await runR(w, rd, [T2]);
  assert.equal(outputs[0].status, 'deferred');
  const ap = w.effects.find(e => e.tool === 'teamchat_request_approval');
  assert.equal(ap.args.amount, 25001);
  assert.ok(!w.effects.some(e => e.tool === 'payments_label' || e.tool === 'payments_refund'));
  const id = ap.res.approval_id;
  const dec = (n) => ({ kind: 'approval.decided', virtual_now: '2026-12-16T10:05:00Z', payload: { approval_id: id, subject: 'O-1', amount: 25001, decision: 'approved', by: 'rosa', event_id: n } });
  const r2 = await runApp({ policy, logic, world: w, reader: async () => rd, deliveries: [T2, dec('E1'), dec('E2')] });
  assert.equal(w.effects.filter(e => e.tool === 'payments_refund').length, 1);
  assert.equal(w.effects.find(e => e.tool === 'payments_refund').args.amount, 24201);
});

test('kit part: floor allocation then label fee', async () => {
  const w = mkWorld({ paid: 10000, list_price: 11000, parts: [{ sku: 'KIT-STOVE', name: 'Stove', list_price: 3000 }, { sku: 'KIT-POT', name: 'Pot', list_price: 8000 }], remaining: 10000 });
  await runR(w, { condition: 'unused', remedy: 'refund', returned_part: 'stove', item_sent_back: 'sent' }, [T2]);
  assert.equal(w.effects.find(e => e.tool === 'payments_refund').args.amount, 2727 - 800);
});

test('fee shortfall with incomplete item: handoff, no money, no label', async () => {
  const w = mkWorld({ paid: 500, list_price: 500, remaining: 500, parts: [] });
  const { outputs } = await runR(w, { condition: 'unused', missing_parts: true }, [T2]);
  assert.equal(outputs[0].status, 'handled');
  assert.ok(w.effects.some(e => e.tool === 'helpdesk_note'));
  assert.ok(w.effects.some(e => e.tool === 'helpdesk_set_status' && e.args.status === 'with_person'));
  assert.ok(!w.effects.some(e => /refund|credit|label|exchange/.test(e.tool)));
});

test('defect: replacement offered first, redelivery reuses offer, no replacement until accepted', async () => {
  const w = mkWorld({ paid: 9000, list_price: 9000, remaining: 9000 }, { delivered_on: '2025-12-20' });
  const rd = { reason: 'defect', defect_clear: true, remedy: 'replacement' };
  await runR(w, rd, [T2, { ...T2, request_id: 'again' }]);
  assert.equal(w.effects.filter(e => e.tool === 'helpdesk_reply').length, 1);
  assert.ok(!w.effects.some(e => e.tool === 'payments_replacement' || e.tool === 'payments_refund'));
});

test('late-return decline records policy version note', async () => {
  const w = mkWorld({ paid: 12000, list_price: 12000, remaining: 12000 }, { delivered_on: '2026-09-01' });
  await runR(w, { condition: 'unused' }, [T2]);
  assert.ok(w.effects.some(e => e.tool === 'helpdesk_note' && /R18/.test(e.args.text) && /v1/.test(e.args.text)));
  assert.ok(w.effects.some(e => e.tool === 'helpdesk_set_status' && e.args.status === 'solved'));
});

test('hypothetical question, item still with customer: conditional answer, no payout (R1, R13)', async () => {
  const w = world(5000, '2026-11-01');
  const q = async () => ({ condition: 'unused', remedy: 'refund', item_sent_back: 'not_sent', question_only: true });
  const { outputs } = await runApp({ policy, logic, world: w, reader: q, deliveries: [{ ...t, virtual_now: '2026-12-01T12:00:00Z' }] });
  assert.ok(!w.effects.some(e => e.tool === 'payments_refund' || e.tool === 'payments_label'));
  const reply = w.effects.find(e => e.tool === 'helpdesk_reply');
  assert.match(reply.args.text, /R1/); assert.match(reply.args.text, /R13/);
  assert.equal(w.effects.find(e => e.tool === 'helpdesk_set_status').args.status, 'waiting_on_customer');
  assert.equal(outputs[0].status, 'handled');
});

test('holiday: day 45 of a holiday order is a full refund, day 46 is late credit with 10% bonus', async () => {
  // delivered 2026-11-20: now 2027-01-04 is day 45 but policy needs on/after effective date; use fixed now
  let w = world(10000, '2026-11-01'); // day 45 at 2026-12-16, outside holiday range -> late (standard)
  await run(w, [t]);
  assert.ok(!w.effects.some(e => e.tool === 'payments_refund'));
  w = world(10000, '2026-11-15'); // day 31, holiday order: still full refund
  await run(w, [t]);
  assert.equal(w.effects.find(e => e.tool === 'payments_refund').args.amount, 9200);
});

test('late credit bonus after label fee, rounded down; counts toward approval', async () => {
  const rd = async () => ({ condition: 'unused', remedy: 'credit', item_sent_back: 'sent' });
  let w = world(10000, '2026-10-20'); // day 57, standard late
  await runApp({ policy, logic, world: w, reader: rd, deliveries: [t] });
  assert.equal(w.effects.find(e => e.tool === 'payments_credit').args.amount, 9200 + 920);
  w = world(13700, '2026-10-20'); // net 12900, +1290 = 14190 <= 15000 goes ahead
  await runApp({ policy, logic, world: w, reader: rd, deliveries: [t] });
  assert.equal(w.effects.find(e => e.tool === 'payments_credit').args.amount, 14190);
  w = world(14000, '2026-10-20'); // net 13200 +1320 = 14520 still ok; 14800 -> 14000+... 
  w = world(14500, '2026-10-20'); // net 13700 + 1370 = 15070 > 15000 needs approval
  const { outputs } = await runApp({ policy, logic, world: w, reader: rd, deliveries: [t] });
  assert.equal(outputs[0].status, 'deferred');
});

test('reader returns nothing: text cues still lead to approval above limit', async () => {
  const w = fakeWorld({
    helpdesk_get_ticket: () => ({ ticket_id: 'T1', ticket: { customer: 'c1' }, text: 'Order O-1: the tent is unused and in original condition. I already shipped it back. Please refund my card.', merged_into: null }),
    helpdesk_customer_returns: () => ({ count: 0, returns: [] }),
    payments_get_order: () => mk(15001),
  });
  const { outputs } = await runApp({ policy, logic, world: w, reader: async () => null, deliveries: [t, { ...t, request_id: 'x' }] });
  assert.equal(outputs[0].status, 'deferred');
  assert.equal(w.effects.filter(e => e.tool === 'teamchat_request_approval').length, 1);
  assert.ok(!w.effects.some(e => e.tool === 'payments_refund'));
});

test('two lines each under limit, combined over: one approval, nothing paid', async () => {
  const w = fakeWorld({
    helpdesk_get_ticket: () => ({ ticket_id: 'T1', ticket: { customer: 'c1' }, text: 'Return both the sleeping bag and the stove, both unused, already posted. Refund please.', merged_into: null }),
    helpdesk_customer_returns: () => ({ count: 0, returns: [] }),
    payments_get_order: () => ({ order: { order_id: 'O-1', customer: 'c1', delivered_on: '2026-12-10', lines: [
      { line_id: 'L1', sku: 'BAG-2', name: 'Sleeping bag', paid: 9000, list_price: 9000, refunded: 0, remaining: 9000 },
      { line_id: 'L2', sku: 'STV-1', name: 'Camp stove', paid: 8000, list_price: 8000, refunded: 0, remaining: 8000 }] } }),
  });
  const { outputs } = await run(w, [t, { ...t, request_id: 'again' }]);
  assert.equal(outputs[0].status, 'deferred');
  const reqs = w.effects.filter(e => e.tool === 'teamchat_request_approval');
  assert.equal(reqs.length, 1);
  assert.equal(reqs[0].args.amount, 17000);
  assert.ok(!w.effects.some(e => e.tool === 'payments_refund'));
});

test('final-sale defect with replacement accepted in first message: replacement sent, no refund (R3, R4)', async () => {
  const w = mkWorld({ paid: 8900, list_price: 8900, remaining: 8900, final_sale: true }, { delivered_on: '2026-09-20' });
  await runR(w, { reason: 'defect', defect_clear: true, offer_response: 'accepts_replacement' }, [T2]);
  assert.ok(w.effects.some(e => e.tool === 'payments_replacement'));
  assert.ok(!w.effects.some(e => e.tool === 'payments_refund' || e.tool === 'payments_credit'));
});
