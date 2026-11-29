# Management Accounting shell

Agreed with Vick on 29 November 2026. This is the structure and implementation contract, not an implemented financial model. The shell has no populated financial records, calculations or live integrations.

## Purpose

Consistently meet profit targets by understanding sales quality, installation profitability and the cost of operating the business. Review results weekly and monthly. Improve gross profit per job so break-even can be achieved with fewer sales and installations rather than relying only on more turnover.

## Navigation

| Section | Separate boards |
| --- | --- |
| Business Overview | Dashboard, Reports, Notifications, Tasks, Activity Logs, Red Line Tags |
| Work Files | Client Job Files, Upcoming Clients, Client Payments, Operating Cost, Income, Expense, Owner Equity, Cash & Allocation |
| Management Accounting | Sales Profit Forecast; Monthly Profit & Loss; Break-even & Sales Targets |
| Source Management | Chart of Accounts; Running Cost; Bank Statement Review; Source Documents |
| Inventory Control | Existing warehouse and supplier boards, unchanged |
| Review & Month End | Weekly Review, Month End, Close History |

Use separate routed boards under an expandable heading, not three unrelated tabs on one page. Weekly and Monthly are related views inside each profit board. The P&L board retains its monthly name while allowing weekly progress review. Targets retains Monthly Target, Calculation Method and Projections and includes weekly targets. Preserve old deep links: `#salesperformance` opens Sales Profit Forecast; `#salesperformance/installed` opens Monthly Profit & Loss; `#profitmargin` opens Management Accounting. Existing `#gross`, `#final`, `#targets/calculation`, `#targets/projections` and Month End routes remain available.

## Formulas and measurement rules

- Total Sales Price − Direct Cost = Gross Profit.
- Gross Profit − Operating Cost = Net Profit, labelled **before income tax** for this management reporting scope.
- GP % = GP / revenue; net margin % = net profit / revenue. Zero or missing revenue has no meaningful percentage; it must not produce an invented percentage.
- Use an explicit, consistent ex-GST management basis after GST mapping is reviewed. No silent conversion of source values.
- Include reviewed income components once. STC classifications stay separate in the approved Chart of Accounts; identify entitlement, source and timing before treating them as earned revenue.
- Direct job costs reduce GP. Period operating expenses then reduce net profit. No cost belongs in both totals. The next review determines classification; this shell does not change the locked codes or existing records.
- Running Cost provides planned cost assumptions. Reviewed expenses provide actual costs. They are not added as two expenses. Prepaid costs follow coverage periods rather than payment dates. Inventory purchases do not automatically become the entire period's job cost.
- Owner contributions/drawings, loan principal and internal transfers do not become operating costs or revenue. Review interest, fees and other relevant period costs before finalising the management net-profit result.

## Board 1: Sales Profit Forecast

Source: **Work Management → Sales Management**. Use a shared order reference to link to jobs and costs; do not create a duplicate sales-entry register in Accounting CRM.

For the confirmed-sales cohort in a selected week/month, show order count, sales value, estimated direct costs, estimated GP, GP %, period operating-cost budget and forecast net profit/shortfall. Show cost coverage, target achievement and outstanding installation backlog. Confirmed-sale criteria and cancellation handling require field-level review.

This answers: “Is the work sold generating enough expected margin to cover the cost base?” Booked sales may install later. Subtracting a chosen period's budget here is a clearly labelled planning scenario, not proof of actual profit earned in the sales month. Keep the scenario cost period explicit. Do not add its result to installed profit.

## Board 2: Monthly Profit & Loss

Source: **Work Management → Job Management**, plus reviewed client income/direct costs and period operating expense records. Installation completion provides operational context; earned revenue treatment must be explicitly reviewed, especially partial jobs and STC.

Use columns Original Estimate, Latest Forecast, Actual, Difference and Completeness for revenue, direct costs, GP, operating costs, net profit and margin measures. Retain the original estimate when actuals arrive. Latest Forecast = recorded actual amounts + remaining estimated amounts for the same scope. Replace an estimate once; do not add the estimate and actual together. A missing invoice is Pending, not a zero cost or a saving.

Include jobs sold in earlier months but completed/earned in the reporting period. Partially installed work stays explicit and cannot automatically recognise the full order value. Match revenue and costs to the appropriate jobs and reporting periods. Allocate overhead once at period level; any future per-job overhead allocation must reconcile to that same total.

Month status: Provisional → Ready for Review → Finalised, with a future controlled revision path for late information. Finalisation requires checked revenue, direct costs, overhead coverage, completeness, evidence and approval. The shell displays no final results.

## Board 3: Break-even & Sales Targets

Source: reviewed cost budget, expected margin/product mix and desired pre-tax net profit. Show break-even sales value, required order/installation counts, sales and install targets, GP/net profit targets, achievement, differences and remaining gap. Prepare approved, versioned team/rep targets for **Sales CRM**; nothing is sent in the shell.

Standard planning method:

- Contribution = sales minus variable costs.
- Contribution ratio = contribution / sales.
- Break-even sales = fixed operating costs / contribution ratio.
- Required sales = (fixed costs + desired profit) / contribution ratio.
- Required counts use reviewed representative per-job contribution and round up. Required sales divided by expected average selling price is another volume estimate only where price/mix assumptions are consistent.

Direct versus operating is a different question from fixed versus variable. GP % can act as the planning ratio only when a reviewed mapping makes it equivalent to contribution %. A zero/negative ratio cannot produce a valid break-even target. Product mix, installation capacity, lead times and margin guardrails matter. Preserve approved targets rather than rewriting history as forecasts change.

## Weekly and monthly price and margin tracking

Show median sales price (middle order price), average sales price (sum / order count), GP per order/install, GP %, net profit, net margin, counts and target variances. “Mediam” is interpreted as median, displayed alongside average pending confirmation. Do not multiply median price by count to claim total revenue.

Use the same price basis and comparable product/job cohorts; cancellation, discounts, extras, STC and partial jobs need explicit treatment. Weekly periods use Australia/Sydney; the precise week boundary must be agreed and consistently applied. A weekly operating-cost allocation must sum to the underlying covered period without duplication. Preserve the mandatory end-of-week Running Cost review for every changed actual head, both increases and decreases, with incomplete weeks flagged for review.

## Source Management

- **Chart of Accounts:** approved code, parent, account name, reporting classification, effective date and approval. Codes remain locked; Direct / Operating / Other classification is pending review.
- **Running Cost:** existing recurring commitments, coverage, frequencies, projected/actual views. Moving its navigation link does not create or change records.
- **Bank Statement Review:** coverage register and statement-line tally layout, source matching, account head, job/period, evidence, discrepancies and review status. Detect duplicate statement lines and incomplete coverage when built. A bank line alone does not establish revenue earned, installation, an expense consumed or a stock cost. Tallying supports management review; official bank reconciliation and ledger entries remain in Gimbla/Xero.
- **Source Documents:** reference, type, covered period, version, source location, received date, reviewer/status. Future imports must have provenance and duplicate controls. Commercial files do not belong in deployed assets or GitHub.

## Next review and implementation boundary

1. Review Direct Cost versus Operating Cost classification against existing approved heads with Vick; preserve locked account codes.
2. Review fixed/variable behaviour for target maths; resolve job/period attribution and prepaid treatment.
3. Agree source fields, sale confirmation, installation/earned-income timing, partial jobs, tax basis and complete net-profit scope.
4. Then implement validated calculations and connections with test coverage. Reconcile the resulting management totals to Gimbla/Xero.

No source records were uploaded in this change. No bank feed, accounting posting, CRM handover, scheduled notification or production approval system is implemented. Existing inventory and stored financial data remain untouched. This change is saved locally and handed over in GitHub; it does not deploy the software.

## Method references

- [Business Queensland: Budgets and forecasts](https://www.business.qld.gov.au/running-business/finance/essentials/budgets-forecasts) — budget versus forecast and performance comparison.
- [ACCA: Cost-volume-profit analysis](https://www.accaglobal.com/uk/en/student/exam-support-resources/fundamentals-exams-study-resources/f5/technical-articles/CVP-analysis.html) — contribution, break-even and target-profit planning.
