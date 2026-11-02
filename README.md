# accounting-crm
Accounting software and CRM — design, planning, and development.

The approved visual direction is **navy and teal**. See [design notes](docs/design.md) for the colour palette.

## Working prototype

A dependency-free browser prototype for management reporting and planning. Run with Node.js 22 or newer:

```sh
node scripts/serve.mjs
```

Open `http://127.0.0.1:4173`. Run calculation and workflow checks with `node --test tests/*.test.mjs`.

### Sections

- Business Overview: actual revenue, direct costs, expense heads, GP and net profit before income tax.
- Targets & Projections: monthly targets, calculation methods, remaining-month forecasts and a Sales CRM link shell.
- Running Costs: a separate section for cost heads, recurring items, fixed/variable classification, weekly/monthly/yearly budgets and source assumptions.
- Inventory: Stock & Demand, products/suppliers, FIFO sales allocations, rep holds, purchasing/quote checks, receiving/evidence, warehouse slips/dispatch, quick issues, returns/adjustments, stocktakes, buying planner, provisional valuation and history.
- Cash & Allocation: planning commitments against a sample cash balance.
- Review & Close: weekly sample actuals, month-close checklist, commentary and versioned actual snapshots.
- Control Performance: CSV reports, local activity logs, in-app notifications and red line tags.

Cash records and additional financial report layouts remain shell-ready areas. The target calculator supports manual, sales volume, daily sales and cost/profit planning methods. Inventory now has browser-local workflows; see [inventory build notes](docs/inventory-build.md) and [agent instructions](AGENTS.md).

### Current limits

All figures are illustrative. Changes persist in browser local storage, separately for each browser and origin. This is not a production database, authenticated multi-user app or tamper-resistant audit log. Gimbla, Xero and Sales CRM integrations are not connected. No payments, accounting entries, BAS, payroll or reconciliation are performed.

Inventory uses a browser-local batch ledger with provisional purchase-cost references and bin transfers. Shared storage, authenticated warehouse roles, full accounting valuation/landed costs and CRM field contracts remain future work. Photo/PDF evidence stays in this browser, with quota checks. Stock movements do not post accounting cost of sales. Financial results use seeded accrual totals, not imported source data. Net profit is labelled before income tax. Weekly/yearly expense equivalents are clearly distinguished from recorded actuals.

See [product scope](docs/product-scope.md) for the agreed direction and remaining integration decisions.
