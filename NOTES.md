# Round 12 notes (mold v5, halden-order-1)
- v5 drops the holiday cohort and the late-credit bonus; removed both. Window is 30/31/60 for everyone.
- Parameter names changed in v5; added pol(ctx) in logic.mjs that maps them (label_fee and approval_limit dollars -> cents).
- Approval limit is 250 dollars (25000 cents), strictly above needs approval; amount is the net payout.
- Tests: holiday/bonus tests replaced by no-holiday, no-bonus, day 60/61; old limit tests moved to 25000.
- Open: approval uses net payout, not gross; confirm.
- Open: shipping reimbursement above 0 is always handed off; approval revalidation reruns the whole flow.
- Open: no boundary tests for 90/91 history days; refund.settled only acknowledged.
