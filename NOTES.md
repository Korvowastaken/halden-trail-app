# Round 7 notes (halden-change-1, spec v2)
- Fix R3: a defect report in normal use (e.g. seam split) was not read as a defect when ctx.read missed it, so it fell to the ordinary path and was declined.
- fillGaps() now sets reason=defect (and defect_clear when normal use is stated) from the text. This makes the replacement offer happen.
- Redelivery reuses the recorded offer (unchanged logic).
- 14 existing tests pass; no new test for the defect fallback.
- Open: no day 45/46 boundary test; shipping reimbursement always handed off.
- Open: revalidation after approval reruns the whole flow.
