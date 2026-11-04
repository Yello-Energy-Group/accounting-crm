# Profit Margin and Money Data

Added 5 November 2026. Business Overview now contains Profit Margin (Gross Profit, Running Cost, Operating Cost, Final Margin), Money Data (Income, Expense, Owner Equity) and Payment Chasing. Existing seven-section navigation, inventory, and illustrative financial summary are preserved.

The new workbook starts empty and persists as `performance` within the existing browser-local state. Existing financial and inventory records are not migrated into inferred client accounts or added to the new reports. No live accounting or Sales CRM connection is implemented. Local QA records are not included in deployed source.

## Sources and calculations

- Create a client / sales-order reference. Income rows use OFP, STC or Extras; the supplied OFP acronym is deliberately not expanded. Amounts are entered ex GST. Expected payment date, earned date and receipt date have different purposes.
- Gross Profit is a full-deal forecast across all dates: income total less Supplier, Wages, Comms, Electrician and Material expenses for the same client/order. Both estimated and recorded direct costs are included; update the original estimate when it becomes recorded rather than adding it again. Costs-reviewed is an entered management check, not authenticated approval. Income/cost revisions clear that check.
- Expense is the source for direct and operating costs. Each unique reference identifies one captured cost or category summary. Users must not capture the same bill again as a weekly summary; matching different external references cannot be detected automatically. Amount edits replace the record rather than adding a second amount.
- Weekly, fortnightly, monthly and annual/prepaid defaults calculate an inclusive coverage end; custom coverage dates remain editable. Cost is spread daily across coverage. Cumulative cent rounding conserves the original total across adjacent reporting periods. This is a straight-line management allocation assumption, not an accounting-policy determination or tax calculation.
- Operating Cost groups recorded operating expenses by head for Monday–Sunday weeks, calendar months or calendar years. It shows consumed expense and future unconsumed cost separately from paid-to-date information. Payment entries are ex-GST management context, not a complete bank cash ledger or certified prepaid-asset balance.
- Running Cost reads the existing recurring budget register. Weekly equivalents use annual/52 planning normalization. It is never subtracted again in Final Margin.
- Final Margin uses income with an earned date in the period, less recorded direct-cost consumption and recorded operating-cost consumption. Estimated costs, unearned income, receipts, contributions and drawings are excluded. Figures remain provisional until complete and reconciled. Direct expense coverage and income earned dates require review to avoid mismatched periods. No partial revenue recognition, GST, tax lodgement, accounting posting or ledger lock is supplied.
- Payment Chasing derives its balance from Income less linked partial receipts. Duplicate receipt references and overcollection are rejected. Follow-up owner, status, note, next date and promised date are captured; previous notes remain visible. No emails or SMS are sent.
- Owner Equity records contributions and drawings only; no opening-capital reconciliation or retained-earnings ledger is implied.

## Controls and limits

Domain commands clone before validation; failed operations do not mutate state. References are unique per source sheet, invalid coverage is rejected, and income cannot be reduced below recorded receipts. Workbook writes reject stale workbook revisions and merge the latest stored root to preserve inventory changes. Browser quota failures prevent a successful save. This does not provide secure multi-user concurrency, immutable audit history, backups or cross-device sharing. Other pre-existing financial demo writes still use their existing persistence path.

The existing month-close workflow applies to illustrative financial periods, not a ledger lock on this management workbook. Before production use, establish source imports, review revenue/cost recognition and chart mappings with the accountant, add credit/cancellation/reversal workflows, durable shared storage, permissions and reviewed close snapshots.

## Verification

35 domain tests passed: existing finance and inventory tests plus eight workbook tests covering source-based deal GP, partial receipts and duplicate rejection, prepaid allocation, cent conservation across leap dates, equity/estimate exclusions, replacing weekly expense values, income changes below receipts, and invalid coverage.

Browser QA on localhost used a separate sample client: $10,000 income and $6,000 supplier cost produced $4,000 GP (40%). Annual $3,650 insurance from 1 January–31 December produced $310 October consumption and $610 unconsumed after October. Coverage defaults, client entry, income entry, direct/operating expense entry and the payment worksheet were checked through the UI.
