# Round 3 notes
- Fixed C-R1-01: a customer who still has the item or only asks "can I get a refund if I return it?" was paid at once. No payout is ready.
- Reader schema: item_sent_back 'not_sent' now also covers "still have it / not started a return / if I return it". New field asks_conditionally.
- Code: payout is held (free label, conditional reply naming R1, R13, status waiting_on_customer) when item_sent_back is 'not_sent', or asks_conditionally is true and the item is not 'sent'.
- Everything else is unchanged from the r2 code. R12/R15 paths untouched. Tests: tests/logic.test.mjs (10 pass; run it by file, since `node --test tests/` fails to find the directory in this Node).
- Open: defect coverage boundary treats the anniversary day as covered; incident date comes from the reader.
- Open: real ticket thread shape unknown (is `text` only the latest message?); shipping reimbursement always handed off.
- Open: readiness is not verified by any tool, so an unclear "sent" status still pays.
