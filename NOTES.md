# Round 21 notes
- Mold v7 renamed parameters: pol() now reads refund_window_last_day, late_window_last_day, incomplete_item_deduction, defect_window, helpdesk_retry_max (the old names were undefined).
- Approval limit is 250 (strictly above needs approval); tests updated. Holiday window and R19 bonus tests removed (not in mold v7; code paths stay inert without their parameters).
- Payouts now store state `payout:<refundId>` and `payout:<order>:<line>` mapping to the ticket.
- New refund.settled handler (aliases refund.completed, payment.settled): finds the ticket, adds an internal note, sets solved (with_person if the status says failed).
- Open: gift credit amount and multi-line shipping refunds are handed off; the settlement payload shape is a guess (refund_id/id, order_id, line_id, status).
