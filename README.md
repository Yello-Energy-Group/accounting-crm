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

- Business Overview: Dashboard, Reports, Notifications, Tasks, Activity Logs and Red Line Tags.
- Work Files: client worksheets, upcoming clients, payments/chasing, operating costs, income, expenses, equity and cash allocation.
- Management Accounting: **Sales Profit Forecast**, **Monthly Profit & Loss**, **Break-even & Sales Targets** — separate boards with weekly/monthly tracking, GP, net profit before tax, median/average prices and target layouts.
- Source Management: **Chart of Accounts**, **Running Cost**, **Bank Statement Review**, **Source Documents**.
- Inventory Control: existing working warehouse and supplier boards.
- Review & Month End: weekly review, close checklist and close history.

The new financial boards are **structure only**: no populated data, live connections or new calculations. Work Management's Sales Management and Job Management are the planned sales and installation sources. Running Cost already separates direct and operating costs; its [Heads matching review and new-entry rules](docs/source-tally-rules.md) identify exceptions still needing owner review. See the [Management Accounting specification and rules](docs/management-accounting.md), [inventory build notes](docs/inventory-build.md) and [agent instructions](AGENTS.md).

### Current limits

Financial shell pages hide saved records and figures without changing browser storage. Working inventory changes persist locally, separately for each browser and origin. This is not a production database, authenticated multi-user app or tamper-resistant audit log. Gimbla, Xero, Work Management and Sales CRM integrations are not connected. No payments, accounting entries, BAS, payroll or bank reconciliation are performed.

Inventory uses a browser-local batch ledger with provisional purchase-cost references and bin transfers. Shared storage, authenticated warehouse roles, full accounting valuation/landed costs and CRM field contracts remain future work. Photo/PDF evidence stays in this browser, with quota checks. Stock movements do not post accounting cost of sales. Financial results use seeded accrual totals, not imported source data. Net profit is labelled before income tax. Weekly/yearly expense equivalents are clearly distinguished from recorded actuals.

See [product scope](docs/product-scope.md) for the agreed direction and remaining integration decisions.
