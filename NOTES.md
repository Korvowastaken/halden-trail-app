# Round 8 notes (halden-change-1, spec v2)
- Fix R3/R4: a defect report that already accepts a same-item replacement in the first message now sends the replacement (+free label) at once; no refund/credit.
- fillGaps() also detects accept/decline of a replacement from text, and more failure words (snapped, came off).
- Offer-first flow unchanged when the customer has not accepted.
- Added test for final-sale defect with accepted replacement.
- Open: no day 45/46 boundary test; shipping reimbursement always handed off.
- Open: revalidation after approval reruns the whole flow.
