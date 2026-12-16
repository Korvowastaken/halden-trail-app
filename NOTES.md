# Round 4 notes (change order halden-change-1, spec v2)
- R1: holiday window (45 days) when delivery date is in the holiday range and today >= holiday_policy_effective_date; else 30. Read from policy parameters.
- R2: late period starts after the applicable full-refund window; 10% bonus (rounded down) on late store credit after the label fee. Not on refunds, exchanges or R3.
- R10/R15: limit now 15000 from policy; the bonus counts in the compared amount (net includes bonus).
- Tests updated for the $150 limit; added holiday and bonus tests (12 pass). Run `node --test tests/logic.test.mjs`.
- Open: the R15 approval compares the pre-deduction amount, so a $150 item can pass but $150.01 asks.
- Open: the holiday window test only covers days via fixed now 2026-12-16; no day 45/46 holiday boundary test yet.
- Open: reader must set question_only / not_sent (from round 3); shipping reimbursement always handed off.
