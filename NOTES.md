# Round 2 notes
- Approval now asked BEFORE any label/readiness step (R10/R15); subject = order id; amount = max(gross, after, net). Readiness (label + wait) only when the customer explicitly says "not sent" (R13), after approval.
- R3: replacement offer recorded in state (offer:<ticket>); redelivery reuses it; replacement only after customer accepts. Declined/out-of-stock falls back to full item refund (no fee), via approval gate.
- Fee shortfall (after deduction < fee) is checked before asking the remedy, so no label/reply asks; hand off with note + with_person (R14, R5, R7).
- Kit parts: returned part matched from reader hint or ticket text; refund = floor(paid*part_list/sum_part_lists), capped by remaining (R12). Unclear part -> ask. Parts read from `parts` or `kit_parts`.
- Declines add an internal note naming R18 and the policy version.
- Approval decision verified through teamchat_get_approval; duplicates ignored via ctx.approvals.decide.
- Open: defect coverage boundary treats the anniversary day as covered; incident date comes from the reader.
- Open: real ticket thread shape unknown (is `text` only the latest message?); shipping reimbursement always handed off.
- Tests: tests/logic.test.mjs (9 pass).
