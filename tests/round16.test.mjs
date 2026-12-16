import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as logic from '../app/logic.mjs';
import { fakeWorld, runApp } from '../kit/testing.mjs';

const policy = JSON.parse(fs.readFileSync(new URL('../app/policy.json', import.meta.url)));
const text = "The stove kit came with a blue windscreen instead of the green one I ordered. It's still in its box. I'm sending just the windscreen back today, with everything that came with it.";
const parts = [{ sku: 'SCREEN-GREEN', name: 'Green windscreen', list_price: 4000 }, { sku: 'BURNER', name: 'Burner', list_price: 6000 }, { sku: 'CASE', name: 'Carry case with windscreen pocket', list_price: 1000 }];
const world = (txt = text) => fakeWorld({
  helpdesk_get_ticket: () => ({ ticket_id: 'T', ticket: { customer: 'c', order_id: 'O', status: 'open' }, text: txt, replies: 0, merged_into: null }),
  helpdesk_customer_returns: () => ({ count: 0, returns: [] }),
  payments_get_order: () => ({ customer: 'c', delivered_on: '2026-10-04', gift: false, dispute_open: false, lines: [{ line_id: 'L1', sku: 'STOVE-KIT', name: 'Camp stove kit', paid: 13499, final_sale: false, refunded: 0, credited: 0, remaining: 13499, kit_parts: parts }, { line_id: 'SHIP', paid: 0, remaining: 0 }] }),
});

test('kit: tied part words and whole_kit=true from the reader still price the single part (R12, R5)', async () => {
  const w = world();
  const reader = async () => ({ condition: 'unused', reason: 'wrong_item', returned_part: 'blue windscreen', whole_kit: true });
  await runApp({ policy, logic, world: w, reader, deliveries: [{ kind: 'ticket.created', virtual_now: '2026-10-13T12:00:00Z', payload: { ticket_id: 'T', order_id: 'O' } }] });
  assert.equal(w.effects.find(e => e.tool === 'payments_refund').args.amount, Math.floor(13499 * 4000 / 11000));
  assert.equal(w.effects.find(e => e.tool === 'payments_label').args.free, true);
});

test('kit: unclear part falls back to a second read with the part list before asking (R12, R16)', async () => {
  const w = world('Wrong thing came in my stove kit, still boxed, sending it back.');
  const reader = async ({ schema }) => schema.properties.returned_sku ? { returned_sku: 'BURNER' } : { condition: 'unused', reason: 'wrong_item' };
  await runApp({ policy, logic, world: w, reader, deliveries: [{ kind: 'ticket.created', virtual_now: '2026-10-13T12:00:00Z', payload: { ticket_id: 'T', order_id: 'O' } }] });
  assert.equal(w.effects.find(e => e.tool === 'payments_refund').args.amount, Math.floor(13499 * 6000 / 11000));
});
