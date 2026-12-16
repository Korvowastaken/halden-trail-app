# Halden Trail: the client's systems

Source: `node kit/practice.mjs` on the PRACTICE copy, `kit/CONTRACT.md`, `mold/mold.v7.yaml`, and the tool descriptions.
Every result comes back as `{"result": {...}}`. A failure comes back as `{"error": "<tool>: <code>"}`.

**Important:** the practice copy holds NO tickets, orders, customers or approvals. I tried many ids and the email/customer lookups returned nothing. So `helpdesk_get_ticket`, `payments_get_order` and the mutating payments and helpdesk tools were **never seen to succeed**. Their success shapes below come from the tool descriptions and `kit/CONTRACT.md`, and are marked UNSEEN. Do not trust them for field names until a live record is read. Read them through a tolerant reader (wrapped or bare, list or id-keyed object).

Facts and conventions:
- Money: the payments tools say "cents" (minor units, integers). Mold limits are in USD (`approval_limit` 250, `label_fee` 8, `cents_per_usd` 100). The unit of `teamchat_request_approval.amount` is only "minor units" in its schema, and the mold lists it as an open question.
- Channel names have no `#`: `refund-approvals`.
- Every mutating tool needs `idempotency_key` (1-200 chars). A repeat with the same key returns the first result and changes nothing (SEEN for `teamchat_request_approval`: the same `ap_1` came back).
- All string arguments are 1-200 chars (`text`/`reason` up to 2000). `additionalProperties` is false everywhere. A wrong or missing argument gives `{"error":"<tool>: {\"ok\":false,\"data\":null,\"error\":{\"code\":\"invalid_args\",\"message\":\"<tool>: check arguments\"},\"grade\":null}"}`. SEEN, for `helpdesk_get_ticket` with no args and `helpdesk_customer_returns` with `days: 0`.
- Helpdesk can answer 503 `service_unavailable` (Sam). Retry the same call with the same key, wait 1s, at most 3 retries (UNSEEN in practice).

## Helpdesk

### helpdesk_get_ticket
Reads one ticket. Args: `ticket_id: string`.
Result (UNSEEN, per CONTRACT): `{ ticket_id, ticket: {customer, order_id, channel, text, status, ...}, text, replies, merged_into }`. The customer's message is the TOP-LEVEL `text`; `ticket.text` is often empty. `replies` is the reply count (the description says "reply count"; its type is unconfirmed, number or list). `merged_into` is a ticket id or null.
Errors: `helpdesk_get_ticket: ticket_unknown` (SEEN), `invalid_args` (SEEN).

### helpdesk_customer_returns
Args: `customer: string` (the customer id from the ticket), `days: integer 1..3650`.
Result (SEEN): `{ count: number, customer: string, days: number, returns: [] }`. The element shape of `returns` is unseen (always empty here).
Errors: `invalid_args` (SEEN for days 0).

### helpdesk_note (mutating)
Internal note, not seen by the customer. Args: `ticket_id, text (<=2000), idempotency_key`. Success shape UNSEEN. Errors: `ticket_unknown` (SEEN).

### helpdesk_reply (mutating)
Replies to the customer. Args: `ticket_id, text, idempotency_key`. Success UNSEEN. Errors: `ticket_unknown` (SEEN), `ticket_merged` (per description; reply on the `merged_into` ticket instead).

### helpdesk_set_status (mutating)
Args: `ticket_id, status: open | waiting_on_customer | with_person | solved, idempotency_key`. Success UNSEEN. Errors: `ticket_unknown` (SEEN).

## Payments (test system, amounts in cents)

### payments_find_orders
Args: `query: string` (customer id or email). Result (SEEN, empty): `{ order_ids: string[] }`. No error for no match: it returns an empty list.

### payments_get_order
Args: `order_id: string`. Result (UNSEEN, per description): customer, email, `delivered_on` (local date, day 0), `gift` (bool), `dispute_open` (bool), and `lines[]` with `line_id, sku, name, paid, list_price, final_sale, kit parts (with list prices), refunded, credited, remaining`. The shipping fee is the line `SHIP`. Errors: `order_unknown` (SEEN).

### payments_credit (mutating)
Store credit, never cash. Args: `order_id, line_id, amount (int >=1), customer, reason, idempotency_key`. Success UNSEEN. Errors: `order_unknown` (SEEN).

### payments_refund (mutating)
To the original payment method. Args: `order_id, line_id, amount (int >=1), reason, idempotency_key`. Success UNSEEN. Errors: `order_unknown` (SEEN), `exceeds_remaining` (per description, amount above the line's remaining). Settles later through a `refund.settled` webhook.

### payments_exchange (mutating)
Args: `order_id, line_id, sku, idempotency_key`. Errors: `order_unknown` (SEEN), `out_of_stock` (per description).

### payments_replacement (mutating)
Same item. Args: `order_id, line_id, idempotency_key`. Errors: `order_unknown` (SEEN), `out_of_stock` (per description).

### payments_label (mutating)
Return label. Args: `order_id, line_id, free: boolean, idempotency_key`. No amount argument, and the charge is not exposed. Errors: `order_unknown` (SEEN).

## Team chat

### teamchat_request_approval (mutating)
Args: `channel, subject (ticket or order id), amount (int >=0, minor units), reason, idempotency_key`.
Result (SEEN): `{ approval_id: "ap_1", ok: true, status: "pending" }`. The decision arrives later as an `approval.decided` delivery.

### teamchat_get_approval
Args: `approval_id`. Result (SEEN): `{ approval: { amount: number, minute: number, reason: string, status: "pending"|"approved"|"rejected", channel: string, subject: string } }`. Errors: `approval_unknown` (SEEN).

### teamchat_post (mutating)
Args: `channel, text, idempotency_key`. Result (SEEN): `{ channel: string, ok: true, post_no: number }`.
The teamchat component has the fault `duplicate_decisions` (the same decision can arrive twice).

## Policy

### policy_list
No args. Result (SEEN): `{ pages: [{ id, title, updated }] }`. One page: `returns` ("Returns policy (version 1)", updated 2026-11-01).

### policy_read
Args: `page_id`. Result (SEEN): `{ page: { title, updated, text } }`. The text holds rules R1-R12 (see `mold/mold.v7.yaml` for R1-R17). Errors: `page_unknown` (SEEN). Pages can be out of date.

## Not for the app
- `view`: the harness view (`{run, scenario, components, connectors, evidence, inbox, personas, actions, mechanisms, findings, report, transcript}`). It describes the simulation (people Rosa, Tomás, Ivy, Sam; components helpdesk, payments, policy, teamchat), not client data.
- `practice_reset`: `{instance?: string|null}` returns `{instance, components[], seq}` and undoes all practice changes. The mold excludes it from the app.

## Deliveries the app receives
(From the mold and CONTRACT. None was observable in practice.)
- `ticket.created`: payload `{ ticket_id, order_id }`. `order_id` is a hint, null or empty when the customer gave none. A re-delivery has a new `request_id`. Read the ticket again, and follow `merged_into`. Answer `deferred` while an approval is pending.
- `approval.decided`: payload `{ approval_id, subject, amount, decision: "approved"|"rejected", by, event_id }`. The same decision can arrive twice with different `event_id`s. The mold lists only `event_id` as certain, and how it maps to `approval_id` is an open question. Verify with `teamchat_get_approval` before acting.
- `refund.settled`: a webhook from payments. Payload not documented. Answer `handled` if there is nothing to do.
- `schedule.<job>`: payload `{ job, ... }`. The mold registers no jobs, so do nothing.
- Unknown kinds: answer `handled` with a summary, or `rejected` with the reason.

## Open questions
Those in the mold (return milestone, event_id to approval_id mapping, amount unit in chat, shipping refund and label fee across line calls, R3/R8 and R7/R12 overlaps, telling a new message from a re-delivery). Also: the real shapes of ticket, order and write results, which this practice copy could not show.
