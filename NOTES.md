# Round 18 notes (mold v6, halden-change-1)
- Holiday window: delivery Nov 15-Dec 31 (params) and ctx.now >= v2 effective date => full refund through day 45, late from day 46; else 30/31. Late end stays 60.
- R19: late credit (not defect, not gift, not exchange) gets floor(10%) on net after fee/R7; total incl. bonus goes to approval and to payments_credit. R19 named in rules.
- Approval limit now read from policy (150 dollars); old tests updated to 15000/15001.
- Tests: tests/logic.test.mjs (holiday day 45/46, bonus) ; run `node --test tests/*.test.mjs`; 41 pass.
- Open: bonus may exceed the line's remaining paid amount; payments may refuse (exceeds_remaining) -> handed off.
- Open: gift credit amount needs staff; shipping refund with credit/exchange or multi-line is handed off.
- Open: refund.settled only acknowledged.
