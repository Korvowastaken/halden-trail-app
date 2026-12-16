# Round 5 notes (change order halden-change-1, spec v2)
- Fix: R15 cases answered "handled" with a customer question instead of requesting approval. Likely the reader left condition/remedy/sent-back empty.
- Added fillGaps() in app/logic.mjs: keyword fallback for condition, remedy and item_sent_back when the reader omits them. Reader values still win.
- New test: reader returns null, over-limit refund still requests approval once, no refund moves. 13 tests pass.
- Run tests with `node --test tests/logic.test.mjs` (`tests/` as a directory fails).
- Unverified: I could not see the checks, so the cause is inferred from the code. Not run against the real reader.
- Open: no day 45/46 holiday boundary test yet.
- Open: shipping reimbursement is always handed off.
- Open: approval compares pre-deduction amount, so $150.00 passes and $150.01 asks.
