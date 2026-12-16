# Round 13 notes (mold v5, halden-order-1)
- Wrong-item/unused returns were stuck asking the customer: fillGaps now reads everyday wording (never worn, tags on, still boxed, in its bag) and "ordered X but got Y" / "instead of" as wrong_item when ctx.read is unsure.
- In-window return with no remedy named now gets the R1 default refund (credit only for gift recipients); no remedy question.
- Dropped the "label only, wait until sent back" branch: label (free) and payout happen in the same run; only a clearly hypothetical question ("if I return...") is held.
- Merchant-error refunds add the verified SHIP line as its own refund call; approval compares item net + shipping against 25000 (strictly above).
- Approval subject is now the ticket id (matches the decision payload); store credit goes to the ticket's customer.
- ticket read uses ctx.call with up to helpdesk_attempt_limit tries (no time in any key); on exhaustion: note + with_person.
- Tests: tests/wrongitem.test.mjs added; two old tests updated (hypothetical wording, 503 handoff).
- Open: shipping refund with credit/exchange remedy or in multi-line returns is still handed off.
- Open: approval compares total payout (item + shipping); confirm. No 90/91-day history boundary tests; refund.settled only acknowledged.
