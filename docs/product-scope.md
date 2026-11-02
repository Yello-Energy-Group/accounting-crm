# Accounting CRM: business performance workspace

## Purpose

Summarise business performance, understand spending, control inventory and support projections and decisions. Gimbla or Xero remains the accounting source of truth. The approved visual palette is navy and teal.

## Approved navigation

1. Business Overview — income, expenses, expense heads, running-cost comparisons, GP and net profit.
2. Targets & Projections — Monthly Sales Target, Calculation Method, Projections and Sales CRM Link.
3. Running Costs — a separate main section with Cost Register, Cost Heads, Weekly / Monthly / Yearly summary, and Source & Assumptions.
4. Inventory — operational browser-demo workspaces for Stock & Demand, products/suppliers, FIFO sales allocations, rep holds, purchasing/quote review, receiving/evidence, dispatch slips, quick issues, returns/adjustments, stocktakes, buying planning, provisional valuation and history. CRM/accounting sync remains pending.
5. Cash & Allocation — current cash and planned allocations, plus shells for cash records and allocation heads.
6. Review & Close — weekly review, forecasts, notes, approved snapshots and a variance/action workspace shell.
7. Control Performance — Reports, Activity Logs, Notifications and Red Line Tags, including additional report layouts for running costs, cash and monthly profit reviews.

Business Overview contains Summary, Income & Expense Heads, GP & Net Profit, and Data Sources.

## Shell refinement

The user requested a complete navigable shell, not a production build, on 2 November 2026. Preserve existing demo interactions. Display planned areas explicitly as shell-ready layouts; do not represent them as implemented integrations or inventory workflows.

Running Costs is maintained here as a planning register organised into heads and individual recurring items. Each item has an amount, frequency and fixed/variable classification. Actual expenses will be sourced from Gimbla/Xero later. No actual accounting entries are created by this register.

Target calculation methods: manual monthly target; expected sales/orders times average sale value; daily sales times trading days; and (monthly running-cost budget plus desired operating profit) divided by expected GP margin. Preview before applying. Save the method and assumptions with the selected month's target. Cost-based estimates assume a stable sales mix and margin, and are before finance costs and income tax. Integration with Sales CRM is a visible shell only.

## Boundaries

No daily accounting transaction entry, expense bookkeeping, BAS preparation, statutory financial statements, payroll or bank reconciliation. Inventory operations are within scope. Management reports are within scope.

## Reporting rules

- Actuals, budgets and forecasts are separate. A forecast contains only the remaining period; expected month-end equals actuals plus remaining forecast.
- Gross profit = revenue minus direct costs. Operating profit = GP minus operating expenses. Net profit before income tax includes other income and deducts finance costs. Income tax is not modelled in the prototype.
- Actual margins divide by actual revenue; no percentage is shown when revenue is zero.
- Direct costs versus overhead classifications must be agreed using the real chart of accounts before live use.
- Stock purchases, stock on hand and accounting cost of sales are distinct. Avoid double-counting expense data and inventory movements.
- Financial reports use the selected month; inventory and cash show the current workspace position.
- Month close saves a copy of actual totals and the target. Reopening preserves snapshots and requires a reason. The accounting period in Gimbla/Xero is untouched.
- Recurring costs are planning assumptions. Weekly-to-monthly conversion uses 52/12, quarterly uses 1/3 and yearly uses 1/12. Annualised expense views are not annual actuals.

## Next decisions

- Business entities, industry, currencies and financial-year boundaries.
- Gimbla or Xero source, supported import/API fields, accounting basis, refresh cadence and reconciliation checks.
- Account-to-report-category mapping and treatment of tax, other income and finance costs.
- Names and field contracts for the two other CRMs; stock ownership and duplicate-event prevention.
- Inventory locations, purchasing/receipts, reservations, transfers, stocktakes and valuation policy.
- Production hosting, sign-in, roles, server-side data storage, audit history and backup policy.

The prototype uses fictional data only. It does not establish business-specific accounting definitions.

## Inventory implementation update — 3 November 2026

The user authorised building the agreed inventory workflows after describing their actual supplier/warehouse process. AGENTS.md records the requirements and compact one-row layout preference. See inventory-build.md for implemented behavior, checks and remaining production limits. Earlier shell-only descriptions above refer to the prior milestone; the inventory module now has working browser-local operations.
