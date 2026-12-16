# Round 24 notes
- The three reported failures (C-R2-01, C-R5-01, C-R8-01) pass on the current code with null, "other", "changed_mind" and "wrong_item" readers. The traces in the report look like an older build. I changed no decision flow for them.
- fillGaps: "I bought/ordered the wrong size" is the customer's own mistake. If the reader says wrong_item and no seller-error cue is present, it becomes changed_mind, so the R5 label fee still applies.
- A seller error (wrong item or damage) with a credit request and paid shipping now issues the item credit and refunds the shipping to the original payment method (R5). One approval covers the total (R10). Exchange, and gift credit with paid shipping, still hand off.
- Tests: tests/round24.test.mjs. Run `node --test tests/*.test.mjs`; 54 pass.
- Open: the refund.settled payload shape is a guess. Settlement notes show an empty id when the payout result has none. find_orders results get no order/email match check.
