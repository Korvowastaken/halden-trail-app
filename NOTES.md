# Round 23 notes
- Root cause of R5/R6/R12 failures: "you sent me a red one", "the box had X in it", "supposed to be blue" were not read as wrong item, so the label fee was deducted. fillGaps now has broad wrong-item and arrival-damage cues (also overrides changed_mind/other).
- R8: gift recipient (ticket customer == order.gift_recipient, or differs from buyer) now gets store credit directly (item value less fee unless seller error), to the ticket customer. Gift + defect, or gift + paid shipping on a seller error, still hand off.
- R14: helpdesk read budget is retry_max + 1 calls (first call plus 3 retries); tests updated.
- R9: identification only by order number or email (no lookup by customer id).
- Every waiting_on_customer reply now also writes an internal note (reason, rule ids). Asks cite R15/R9/R17 (not R16).
- Settlement note now lists the case (order, lines, amounts) and the basis (kit allocation, fee, shipping).
- Tests: tests/round23.test.mjs; run `node --test tests/*.test.mjs`.
- Open: settlement payload shape is a guess; gift credit with paid shipping on a seller error is handed off; no real order/email match check on find_orders results.
