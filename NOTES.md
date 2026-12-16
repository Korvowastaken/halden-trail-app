# Round 6 notes (halden-change-1, spec v2)
- Fix R15: a return naming several order lines used to pay only the first line. Added processMulti() in app/logic.mjs.
- Multi-line: per-line caps, one label fee (on first line), one approval for the largest of per-line/combined, gross/net.
- Approval reason lists per-line payouts, fee and net. All funds held while pending; rejected -> handoff.
- Lines are detected from the text (sku, name, or a name word of 4+ letters); text naming 2+ lines wins over the reader's hint.
- Multi-line limits: defects, kit parts, missing parts hand off to staff. Remedy: refund or credit only (late: credit with bonus).
- New test: two lines under limit, combined over: one approval of 17000, no refund. 14 tests pass.
- Run tests with `node --test tests/logic.test.mjs`.
- Open: no day 45/46 boundary test; shipping reimbursement always handed off.
- Open: revalidation after approval reruns the whole flow; a changed plan gets a new approval (plan key includes amounts).
