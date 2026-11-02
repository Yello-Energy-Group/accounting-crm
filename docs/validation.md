# Prototype validation

Validated on 2 November 2026.

## Automated checks

`node --check dist/app.js`

`node --test tests/domain.test.mjs` — 11 tests passed after the shell refinement.

The tests cover accounting profit arithmetic, remaining-period forecasts, zero-revenue margins, recurring-cost conversions, reserved stock protection, cash allocation limits, month-close prerequisites and immutable snapshot values, dynamic red line rules, and CSV escaping/formula safety.

The shell refinement adds coverage for all four sales-target calculation methods, changing cost inputs, and invalid margins/trading days.

## Shell refinement browser checks

- Separate Running Costs navigation and all four internal sections render.
- Added a sample Training & Development cost head and assigned a yearly 1,200 recurring cost; the summary showed 100 monthly and 1,200 yearly.
- Cost-based target preview used 35,780 monthly costs, 40,000 desired operating profit and a 40% GP margin to calculate 189,450. Applied the target and confirmed its saved method on the target summary.
- Confirmed visible inventory shells for purchasing, transfers, stocktakes, reservations, valuation and limited CRM sharing.
- Confirmed the Income & Expense Heads area and its planned income-category layout.
- No browser console errors were observed in the refined pages.

These edits are shell-only: planned workflows remain labelled as unimplemented. Existing local browser data is retained and older cost items receive default heads without resetting the workspace.

## Browser checks

- Desktop overview rendered with navy and teal styling, monthly metrics, performance chart, expense heads and attention flags.
- Updated October sales target from 180,000 to 190,000 and confirmed it rendered.
- Received 10 sample Accessory kit units; on hand changed from 18 to 28 and available stock from 8 to 18.
- Allocated 1,000 sample cash; unallocated cash changed from 23,900 to 22,900.
- Completed all four review checks, added commentary and closed October. Confirmed closed state, revision 1 snapshot and reopen action.
- Confirmed Control Performance activity history includes the close, notifications render, and red line monitoring rules render.
- Inspected a 390-pixel mobile layout; content reflows without document horizontal overflow. Restored default viewport.
- Local server returned HTTP 200.

Browser QA uses a separate local origin. Published preview starts with the original sample data. No production systems were touched.

## Limits

There is no live accounting import or CRM sync to verify. Production security, persistence, concurrent edits, full inventory valuation and integrations remain outside this prototype. Browser-local history can be edited or cleared and is not a production audit trail.
