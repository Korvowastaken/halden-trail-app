# Round 3 notes (restored to 1.1.0-r2 code, then one fix)
- Fix (R1, R13, C-R1-01): a customer who only asks "can I get a refund if I return it" and still has the item no longer gets a payout.
  The reader schema has a new `question_only` flag. `item_sent_back` now reads 'not_sent' when the customer still has the item or hasn't started a return.
- With `question_only` (and not already sent), the app replies conditionally with R1, R13 and the amount, sets waiting_on_customer, and creates no label and no refund.
- Unchanged: the r2 flow for R12 (kit parts) and R15 (approval first, largest amount, subject = order id).
- Earlier design still holds: approval before any label (R10/R15); replacement offer kept in state (R3); fee shortfall hands off (R14, R5, R7); declines note R18 plus the policy version.
- Open: this relies on the reader setting `question_only` or `not_sent`. A message that mentions neither still pays out once the remedy is stated.
- Open: whether `text` holds only the latest message; shipping reimbursement is always handed off; the defect boundary counts the anniversary day as covered.
- Tests: tests/logic.test.mjs (10 pass). Run with `node --test tests/logic.test.mjs`; `node --test tests/` fails on this Node.
