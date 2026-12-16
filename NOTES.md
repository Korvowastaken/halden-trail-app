# Round 11 notes (halden-change-1, mold v4)
- R1/R2: holiday cohort (local delivery 2026-11-15..2026-12-31) gets window end day 45; late credit starts the day after (46). Others 30/31. All from ctx.policy.parameters.
- R2/D9: late store credit gets +10% after the label fee, rounded down, capped at the line's remaining entitlement (R6). Single and multi-line paths.
- R10/D11: approval limit is now 15000; the approval amount includes the bonus.
- Tests: old limit/window tests updated; 4 new holiday/bonus tests (23 pass).
- Open: approval uses the net payout (incl. bonus); confirm vs. gross.
- Open: shipping reimbursement above 0 is always handed off; approval revalidation reruns the whole flow.
- Open: no 60/61 and 90/91 boundary tests for the holiday cohort; refund.settled only acknowledged.
- Open: the holiday dates are matched by full date (2026 only), as the mold gives them.
