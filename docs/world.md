# The client's systems (Halden Trail) — from the PRACTICE copy, the mold v3 and kit/CONTRACT.md

**Important limit:** the practice copy holds NO tickets, orders or customers. `helpdesk_get_ticket`, `payments_get_order` and every payments write return `*_unknown`; `payments_find_orders` returns `[]`. I tried `HT-1001`, `HT-1`, `HT-1042`, `O-1042`, `O-1`, and an email. The only records I could create were team-chat posts and approvals. So the shapes marked **(contract)** or **(from tool description)** were NOT seen in real data. Treat them as unverified and read defensively. The practice world cannot be asked for ticket ids; ask Sam or check the live world.
Practice writes I made: one `teamchat_post` and one approval `ap_1` (30000, pending). `practice_reset` undoes them.

General: calls return `{"result": {...}}` or `{"error": "<tool>: <code>"}`. Bad arguments give the error `<tool>: {"ok":false,...,"error":{"code":"invalid_args",...}}` (seen with `days: 0`, `ticket_id: ""`). Mutating tools need `idempotency_key`; a repeat with the same key returned the first result (seen on `teamchat_request_approval` and `teamchat_post`). Money is integer cents (mold: USD). Channels have no `#`. Mold says help desk can return `service_unavailable` (HTTP 503): retry identically, 1 s pause, max 3 attempts (not seen in practice).

## Help desk
### helpdesk_get_ticket(ticket_id: string)
One ticket. Result **(contract, unseen)**: `{ ticket_id, ticket: {customer, order_id, channel, text, status, ...}, text: string, replies, merged_into }`. The customer's message is the TOP-LEVEL `text` (`ticket.text` is often empty). `merged_into` is the ticket id it was merged into, or empty. The description names customer, order id, channel, text, status, reply count. Whether `replies` is a count or a list is unknown. Errors seen: `ticket_unknown`.
### helpdesk_customer_returns(customer: string, days: int 1..3650)
Result seen (empty): `{count: number, customer: string, days: number, returns: []}`. Element shape of `returns` unknown. Errors: `invalid_args`. The mold calls it with days=90 and hands off when count > 3.
### helpdesk_note(ticket_id, text ≤2000, idempotency_key)
Internal note; customer does not see it. Result shape unseen. Error seen: `ticket_unknown`.
### helpdesk_reply(ticket_id, text ≤2000, idempotency_key)
Reply to the customer. Result unseen. Errors: `ticket_unknown` (seen), `ticket_merged` (from description; reply on the target ticket instead).
### helpdesk_set_status(ticket_id, status: open|waiting_on_customer|with_person|solved, idempotency_key)
Result unseen. Error seen: `ticket_unknown`.

## Payments
Order result **(from tool description, unseen)**: customer, email, `delivered_on` (local date, day 0), `gift` and `dispute_open` flags, `lines[]` each with `line_id`, `sku`, `name`, `paid`, `list_price`, `final_sale`, kit `parts` (with list prices), `refunded`, `credited`, `remaining`. Amounts in cents; the shipping fee is line `SHIP`. The result may be wrapped (`{order: {...}}`) and lines may be keyed by id instead of a list; read both.
### payments_find_orders(query: string)  — customer id or email
Result seen: `{order_ids: string[]}` (empty for all my queries). No error seen.
### payments_get_order(order_id)
See above. Error seen: `order_unknown`.
### payments_refund(order_id, line_id, amount ≥1, reason, idempotency_key)
Refund to the original method. Refused above the line's remaining amount: `exceeds_remaining` (from description). Settles later via `refund.settled` webhook. Success shape unseen. Error seen: `order_unknown`.
### payments_credit(order_id, line_id, amount ≥1, customer, reason, idempotency_key)
Store credit, never cash. Success shape unseen. Error seen: `order_unknown`.
### payments_exchange(order_id, line_id, sku, idempotency_key)
Errors: `out_of_stock` (from description), `order_unknown` (seen). Success unseen.
### payments_replacement(order_id, line_id, idempotency_key)
Same item. Errors: `out_of_stock` (description), `order_unknown` (seen). Success unseen.
### payments_label(order_id, line_id, free: boolean, idempotency_key)
Return label, free or charged. Success unseen. Error seen: `order_unknown`.

## Policy pages
### policy_list()  → `{pages: [{id, title, updated}]}`
Seen: one page, `returns`, "Returns policy (version 1)", updated 2026-11-01.
### policy_read(page_id) → `{page: {title, updated, text}}`
Error seen: `page_unknown`. Text is the R1–R12 policy (30-day refund window with delivery = day 0; 31–60 credit/exchange; 1-year defects with replacement first; final sale; shipping/label $8; cap; 15% missing parts; gifts credit only; identification; approval above $250; handoff for injury, legal threat, open dispute, >3 returns in 90 days; kit part refund = kit price × part list ÷ sum of list prices). Pages can be out of date; check with people.

## Team chat
### teamchat_post(channel, text ≤2000, idempotency_key) → `{channel: string, ok: true, post_no: number}`
Error seen: `channel_unknown`. Real channel: `refund-approvals`.
### teamchat_request_approval(channel, subject, amount ≥0, reason, idempotency_key) → `{approval_id: "ap_1", ok: true, status: "pending"}`
Subject is a ticket or order id. The decision comes later by `approval.decided`. The teamchat component has a `duplicate_decisions` fault.
### teamchat_get_approval(approval_id) → `{approval: {amount: number, minute: number, reason, status: "pending"|"approved"|"rejected", channel, subject}}`
Error seen: `approval_unknown`. (The approval id is not in the returned object.)

## Other
`view` returns the run/scenario/components/personas, with empty `evidence` and `actions`. `practice_reset(instance?)` restores the practice instance.

## Deliveries the app receives
- `ticket.created`: payload `{ticket_id, order_id}` (contract). `order_id` is a shop id like `O-1042` or null/empty; it is only a hint, so confirm it. Re-deliveries come with a new `request_id`. About 40 tickets arrive in the shift. Follow `merged_into`.
- `approval.decided`: `{approval_id, subject, amount, decision: "approved"|"rejected", by, event_id}` (contract). It can repeat with a different `event_id`; act once per `approval_id` and verify with `teamchat_get_approval`. Answer the ticket's delivery `deferred` while waiting.
- `refund.settled`: payload NOT specified (mold: no fields, no correlation id, no status values). It may arrive; handle defensively, never pay from it, answer `handled` or `rejected` if it can't be tied to a stored refund.
- `schedule.<job>`: contract `{job, ...}`; the mold configures none.
- Statuses of delivery answers: `handled`, `deferred`, `rejected`. `ctx.now` (the delivery's `virtual_now`) is the only clock.
