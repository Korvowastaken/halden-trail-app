# Round 10 notes (halden-order-1, mold v3)
- R3: a customer who already declines the same-item replacement in the first message now goes straight to the refund fallback (no second offer). Merchant-fault shipping: no label fee, no hand-off when SHIP paid is 0. Replays are deduplicated by done-state and effect keys.
- R3/R4: a final-sale item whose defect first arose after coverage is declined citing R3 and R4 (non-final-sale: R3, R2).
- Text cues: "I dropped the stool off" is no longer read as misuse; "decline the same-item replacement" is now matched.
- Tests added for both cases (19 pass).
- Open: approval uses the net payout; confirm vs. gross.
- Open: shipping reimbursement above 0 is always handed off; approval revalidation reruns the whole flow.
- Open: no 60/61 and 90/91 boundary tests; refund.settled only acknowledged.
