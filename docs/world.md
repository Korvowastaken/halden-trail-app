# Halden Trail's systems (from the PRACTICE copy)

**Read this first.** The practice copy holds NO seeded tickets, orders, returns or approvals. I tried many ids (`HT-1001`, `O-1042`, `T-1001`, ...), email lookups and customer lookups; all returned empty or `*_unknown`. So the shapes of a real ticket and a real order were never observed. The shapes below are marked **observed** (a real call returned it) or **unverified** (from tool descriptions, `kit/CONTRACT.md` and the mold). Verify the unverified ones against the first live record. The only data present: policy page `returns`, the 4 components, and approvals/posts that I created myself (then removed with `practice_reset`).

General:
- Success is `{"result": {...}}`. Failure is `{"error": "<tool>: <code>"}` (a string).
- Bad arguments (e.g. empty string) give `{"error": "<tool>: {\"ok\":false,\"data\":null,\"error\":{\"code\":\"invalid_args\",\"message\":\"<tool>: check arguments\"},\"grade\":null}"}`.
- Strings are 1–200 chars (texts up to 2000). Money is integer **cents** (the mold says `approval_limit` 25000 = $250).
- Every mutating tool requires `idempotency_key` (string); a repeat with the same key returns the first result and changes nothing. The kit adds it via `ctx.effect`.
- Channel names are written without `#` (`refund-approvals`).
- Unknown record errors seen: `ticket_unknown`, `order_unknown`, `page_unknown`, `approval_unknown`. Errors named only in descriptions (not seen): `ticket_merged` (reply), `exceeds_remaining` (refund), `out_of_stock` (exchange, replacement). Mold also says 5xx/timeouts are uncertain for mutations.

## Read tools

### helpdesk_get_ticket
Read one ticket. Args: `ticket_id` string. Result (**unverified**, per CONTRACT): `{ticket_id, ticket:{...}, text: string (the customer's message, top level; ticket.text is often empty), replies, merged_into: string|null}`. The description also says it carries customer, order id, channel, status and reply count; their exact field names are unknown. Errors: `ticket_unknown` (observed), invalid_args (observed).

### helpdesk_customer_returns
Prior returns of a customer id (as on the ticket) in the last `days` days. Args: `customer` string, `days` integer 1–3650. Result (**observed**, empty): `{count: number, customer: string, days: number, returns: []}`; element shape of `returns` unknown.

### payments_find_orders
Args: `query` string (a customer id or an email). Result (**observed**, empty): `{order_ids: string[]}` (unknown query gives `[]`, not an error).

### payments_get_order
Args: `order_id` string. Result (**unverified**, from description): order with customer, email, `delivered_on` (local date, day 0), `gift` and `dispute_open` flags, and `lines[]` each with `line_id, sku, name, paid, list_price, final_sale`, kit parts with list prices, `refunded, credited, remaining`. Cents. Shipping fee is line `SHIP`. The kit notes field names may differ from descriptions. Error: `order_unknown` (observed).

### policy_list
Args: none. Result (**observed**): `{pages:[{id:string,title:string,updated:string(date)}]}`. One page: `returns`, "Returns policy (version 1)", 2026-11-01.

### policy_read
Args: `page_id` string. Result (**observed**): `{page:{title:string,updated:string,text:string}}`. Text holds R1–R12 (day 0 = delivery day; 30-day window; late 31–60 credit/exchange; defects 1 year; final sale; $8 label fee; 15% incomplete deduction; gifts credit only; approval above $250 strictly; handoffs; kit allocation). Pages may be out of date. Error: `page_unknown`.

### teamchat_get_approval
Args: `approval_id` string. Result (**observed**): `{approval:{amount:number,minute:number,reason:string,status:"pending"|"approved"|"rejected",channel:string,subject:string}}`. Approved/rejected shape not seen (no one decides on practice). Error: `approval_unknown`.

### view
Args: none. Result (**observed**): `{run, scenario, components, connectors, evidence, inbox, personas, actions, mechanisms, findings, report, transcript}`. `scenario.instruction_md` is the brief; `components` are helpdesk, payments, policy, teamchat (teamchat has fault `duplicate_decisions`); `personas` are rosa, tomas, ivy, sam. Builder-side only; the app doesn't need it.

## Changing tools
- **helpdesk_note** `{ticket_id,text,idempotency_key}` internal note. Success shape unseen. Error `ticket_unknown`.
- **helpdesk_reply** `{ticket_id,text,idempotency_key}` message to the customer. Merged tickets refuse (`ticket_merged`). Success shape unseen.
- **helpdesk_set_status** `{ticket_id,status: open|waiting_on_customer|with_person|solved,idempotency_key}`. Success shape unseen.
- **payments_refund** `{order_id,line_id,amount(int cents ≥1),reason,idempotency_key}` to original payment method; `exceeds_remaining` above remaining; settles later via `refund.settled` webhook. Success shape unseen.
- **payments_credit** `{order_id,line_id,amount,customer,reason,idempotency_key}` store credit.
- **payments_exchange** `{order_id,line_id,sku,idempotency_key}`; `out_of_stock`.
- **payments_replacement** `{order_id,line_id,idempotency_key}`; `out_of_stock`.
- **payments_label** `{order_id,line_id,free(boolean),idempotency_key}`; how a charged label collects its fee is unknown (no amount arg).
  All payments tools on an unknown order: `order_unknown` (observed). Line `SHIP` is the shipping fee.
- **teamchat_request_approval** `{channel,subject (ticket or order id),amount(int ≥0),reason,idempotency_key}`. **Observed** result: `{approval_id:"ap_1",ok:true,status:"pending"}`. Decision arrives later as webhook `approval.decided`.
- **teamchat_post** `{channel,text,idempotency_key}`. **Observed**: `{channel:string,ok:true,post_no:number}`.
- **practice_reset** `{instance?: string|null}` practice only; restores seed data. **Observed**: `{instance,components:string[],seq:number}`.

## Delivery kinds (mold v1 + kit contract)
Delivery envelope: `{request_id, product_id, kind, virtual_now, payload}`. Redeliveries get a new `request_id`.
- **ticket.created**: payload `{ticket_id, order_id}`; `order_id` is the shop order id or empty/null. Treat as a hint; read the ticket, follow `merged_into`, apply R9 identification.
- **approval.decided**: payload `{approval_id, subject, amount, decision: "approved"|"rejected", by, event_id}` (per CONTRACT; the mold calls the correlating field unconfirmed). Can repeat with different `event_id` (teamchat fault `duplicate_decisions`). Verify with `teamchat_get_approval`.
- **refund.settled**: webhook per the tool description and brief; payload not documented. Not in the mold's kinds, so answer handled/ignore with a summary.
- **schedule.<name>**: payload `{job, ...}`; the mold enables no jobs.
- Anything else: reject with a reason.

Mold facts used: approval limit 25000 cents, strictly above; channel `refund-approvals`; lookback 90 days, handoff when count > 3; label fee 800 cents; incomplete deduction 15%; rules R1–R20.
