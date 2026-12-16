# The client's systems (Halden Trail), from the PRACTICE copy, mold v5 and kit/CONTRACT.md

**Limit:** the practice copy holds NO tickets, orders or customers. I tried several ticket ids, order ids and an email. `helpdesk_get_ticket` and `payments_get_order` return `*_unknown`, and `payments_find_orders` returns `[]`. I did not see real result bodies for the ticket, order, note, reply, status, refund, credit, exchange, replacement or label tools. Those shapes are marked **(unseen)** and come from tool descriptions, the mold or kit/CONTRACT.md. Read them defensively. The practice world cannot list tickets, so ask Sam or check the live copy.

Practice writes I made: one `teamchat_post` and one approval `ap_1`. I then ran `practice_reset`, which undid them.

## General
- Success is `{"result": {...}}`. Failure is `{"error": "<tool>: <code>"}`.
- Bad arguments (seen with `days: 0`) give `{"error": "<tool>: {\"ok\":false,\"data\":null,\"error\":{\"code\":\"invalid_args\",...}}"}`. That is a JSON string inside the message, not a bare code.
- Mutating tools require `idempotency_key` (1..200 chars). A repeat with the same key returns the first result and changes nothing.
- Money is integer cents. The mold's `approval_limit` is in dollars (250), so compare with 25000 cents. The mold says the currency is USD, and prices include tax.
- Helpdesk `service_unavailable` (HTTP 503) is a known transient error (mold R14, unseen). Retry the same call with the same key after 1 s, up to 3 attempts, then queue the work for recovery.
- All payment calls must go to the test environment (R13).
- Channels have no `#`. The approval channel is `refund-approvals`.

## Help desk
### helpdesk_get_ticket(ticket_id: string 1..200)
Reads one ticket: customer, order id, channel, text, status, reply count, and the ticket it was merged into.
Result **(unseen, per contract)**: `{ticket_id, ticket: {customer, order_id, channel, text, status, ...}, text: string, replies, merged_into}`. The customer's message is the TOP-LEVEL `text`, because `ticket.text` is often empty. `merged_into` is a ticket id or empty. Whether `replies` is a count or a list is unknown.
Errors: `ticket_unknown` (seen).

### helpdesk_customer_returns(customer: string 1..200, days: int 1..3650)
Counts a customer's returns in the last `days` days. The customer id is the one on the ticket.
Result (seen, empty): `{count: number, customer: string, days: number, returns: []}`. The element shape of `returns` is unknown.
Errors: `invalid_args` (seen). The mold calls it with days=90 and hands off when count > 3 (R11).

### helpdesk_note(ticket_id, text 1..2000, idempotency_key)
Adds an internal note. The customer does not see it. Result unseen. Errors: `ticket_unknown`.

### helpdesk_reply(ticket_id, text 1..2000, idempotency_key)
Replies to the customer. Result unseen. Errors: `ticket_unknown`, `ticket_merged` (from the description). On `ticket_merged`, reply on the surviving ticket.

### helpdesk_set_status(ticket_id, status: open | waiting_on_customer | with_person | solved, idempotency_key)
Result unseen. Errors: `ticket_unknown`.

## Payments
### payments_find_orders(query: string)
`query` is a customer id or an email address.
Result (seen, empty): `{order_ids: string[]}`. No error was seen. The mold says to filter by the matching email.

### payments_get_order(order_id: string)
Result **(unseen, from the description)**: customer, email, `delivered_on` (local date, day 0), `gift` and `dispute_open` flags, and `lines[]`. Each line has `line_id`, `sku`, `name`, `paid`, `list_price`, `final_sale`, kit `parts` (with list prices), `refunded`, `credited`, `remaining`. Amounts are in cents. The shipping fee is the line `SHIP`. The result may be wrapped, for example `{order: {...}}`, and lines may be keyed by id. Read both forms.
Errors: `order_unknown` (seen).

### payments_refund(order_id, line_id, amount: int >=1, reason, idempotency_key)
Refunds to the original payment method. Refused above the line's remaining paid amount (`exceeds_remaining`, from the description). It settles later with a `refund.settled` webhook. Success shape unseen. Errors: `order_unknown` (seen).

### payments_credit(order_id, line_id, amount: int >=1, customer, reason, idempotency_key)
Store credit, never cash. Success shape unseen. Errors: `order_unknown` (seen).

### payments_exchange(order_id, line_id, sku, idempotency_key)
Errors: `out_of_stock` (from the description), `order_unknown`. Success shape unseen.

### payments_replacement(order_id, line_id, idempotency_key)
Sends the same item. Errors: `out_of_stock` (from the description), `order_unknown`. Success shape unseen.

### payments_label(order_id, line_id, free: boolean, idempotency_key)
Creates a return label, free or charged. It carries no amount. Success shape unseen. Errors: `order_unknown`.

## Policy pages
### policy_list() -> `{pages: [{id, title, updated}]}`
Seen: one page, `returns`, "Returns policy (version 1)", updated 2026-11-01.

### policy_read(page_id) -> `{page: {title, updated, text}}`
Errors: `page_unknown` (seen). The text is R1 to R12. Pages can be out of date, so check with the people.
- R1: 30-day refund window. Delivery is day 0.
- R2: days 31 to 60 get credit or an exchange only.
- R3: defects are covered for 1 year. Offer a replacement first.
- R4: final sale is declined unless the item is defective.
- R5: shipping. A merchant error gets a free label and the shipping fee back. Otherwise an $8 label fee is deducted once per return.
- R6: the refund cap is what was paid less what was already refunded.
- R7: 15% off an item returned incomplete.
- R8: a gift recipient gets credit only.
- R9: an order number or a matching email is required.
- R10: approval above $250 (exactly $250 needs none).
- R11: hand off an injury, a legal threat, an open dispute, or more than 3 returns in 90 days.
- R12: kit part value is kit price x part list price / sum of the kit's list prices.

## Team chat
### teamchat_post(channel, text, idempotency_key) -> `{channel: string, ok: true, post_no: number}`
Errors: `channel_unknown` (seen with an invalid channel).

### teamchat_request_approval(channel, subject, amount: int >=0, reason, idempotency_key) -> `{approval_id: string, ok: true, status: "pending"}`
`subject` is a ticket or order id. It does not move money. The decision arrives later as `approval.decided`. The teamchat component has the fault `duplicate_decisions`. Ids look like `ap_1`.

### teamchat_get_approval(approval_id) -> `{approval: {amount, minute, reason, status: pending|approved|rejected, channel, subject}}`
The approval id is not echoed in the object. Errors: `approval_unknown` (seen).

## Other tools
- `view` returns `{run, scenario, components, connectors, evidence, people (personas), actions, mechanisms}`. In the practice copy `evidence` and `actions` are empty. The components are helpdesk, payments, policy and teamchat.
- `practice_reset(instance?)` returns `{instance, components: [...], seq}`. It undoes every change made on the practice copy.

## Deliveries the app receives
- `ticket.created`: payload `{ticket_id, order_id}`. `order_id` is a shop id such as `O-1042`, or empty or null. It is only a hint, so confirm it. A re-delivery comes with a new `request_id`. About 40 tickets arrive in the shift. Fetch the ticket and follow `merged_into`.
- `approval.decided`: `{approval_id, subject, amount, decision: "approved"|"rejected", by, event_id}` (per the contract). The same decision can arrive twice with a different `event_id`. Act once per `approval_id`, and verify with `teamchat_get_approval`. Answer the ticket's delivery `deferred` while waiting.
- `refund.settled`: the mold gives no payload fields and no correlation. It cannot finalize a ticket or trigger a payout. Answer `handled`, or `rejected` if it cannot be tied to a stored refund.
- `schedule.<name>`: the mold configures no jobs. Unknown jobs have no side effects.
- Delivery answer statuses: `handled`, `deferred`, `rejected`. `virtual_now` (`ctx.now`) is the only clock.
