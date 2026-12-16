# Round 3 notes (based on the 1.1.0-r2 code)
- Fixed C-R1-01: a what-if question ("can I get a refund if I return it?", item still with customer) no longer pays out.
- New reader field `hypothetical`; `item_sent_back` description now covers "still have it / not started a return".
- In that case: conditional reply (R1/R2 clause, R6, R13, R14, R18 ids), status waiting_on_customer, no label, no refund, no approval request. The check runs after the plan is computed and before the approval gate.
- Everything else is unchanged from r2: approval before readiness (R10/R15), explicit "not_sent" still gets a free label and a wait (R13).
- Earlier notes still hold: R3 offer recorded in state, kit parts floor-allocated (R12), fee shortfall hands off (R14/R5/R7), declines name R18.
- Open: defect coverage boundary treats the anniversary day as covered; incident date comes from the reader.
- Open: real ticket thread shape unknown (is `text` only the latest message?); shipping reimbursement always handed off.
- Open: a customer who has not said whether the item was sent and is not asking a what-if question is still paid. That is the r2 behaviour.
- Tests: `node --test tests/logic.test.mjs` (10 pass). `node --test tests/` fails on this Node version.
