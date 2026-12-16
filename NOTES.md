# Round 22 notes
- Removed the invented rule id R18 and duplicated ids from replies, notes and summaries. Decisions now cite the clause (R1/R2/R3) plus R5, R6, R9, R10, R11, R13, R17 (R16 only when an approval is involved).
- Refund replies say "Settlement is pending". The approval request now also writes an internal note (approval id, amount, pending) before status open + deferred.
- Settlement note cites the stored rule ids, order, line, amount; every payout (item and SHIP) is recorded by refund id, order+line, ticket and order. Settlement with no matching id falls back to ticket_id, order, or the last payout.
- Replacement consent ("happy for you to send it", "if you have another") is now read as accepting; curly apostrophes are normalised so "don’t send another" is a decline. Out of stock then gives free label + full refund.
- Tests: tests/round22.test.mjs (run with node --test tests/*.test.mjs; `node --test tests/` fails to resolve the dir).
- Open: gift credit amount and multi-line shipping handed off; settlement payload shape is a guess; the cause of the R1-01/R17-01 failures was not visible, so wording/rule-id fixes are best effort.
