# Prototype validation

Validated on 2 November 2026.

## Automated checks

`node --check accounting-app/dist/app.js`

`node --test tests/domain.test.mjs` — 9 tests passed.

The tests cover accounting profit arithmetic, remaining-period forecasts, zero-revenue margins, recurring-cost conversions, reserved stock protection, cash allocation limits, month-close prerequisites and immutable snapshot values, dynamic red line rules, and CSV escaping/formula safety.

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
