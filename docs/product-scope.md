# Accounting CRM: business performance workspace

## Purpose

Summarise business performance, understand spending, control inventory and support projections and decisions. Gimbla or Xero remains the accounting source of truth. The approved visual palette is navy and teal.

## Approved navigation

1. Business Overview — income, expenses, expense heads, running-cost comparisons, GP and net profit.
2. Targets & Projections — monthly sales targets, recurring-cost budgets, forecast results and eventual Sales CRM connection.
3. Inventory — full inventory control is the intended end state; the initial prototype covers catalogue, stock availability and movements.
4. Cash & Allocation — current cash and planned allocations, kept distinct from accounting expenses.
5. Review & Close — weekly review, actuals versus remaining forecast, notes and approved month-end snapshots.
6. Control Performance — Reports, Activity Logs, Notifications and Red Line Tags.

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
