# Accounting CRM project instructions

## Purpose and boundaries

Business performance, planning and product inventory control. Gimbla or Xero is the accounting source of truth; Sales CRM owns sales opportunities/orders. No BAS, payroll, bank reconciliation or daily accounting ledger entry. Use the approved burgundy shell palette below. Preserve existing financial and inventory workflows and data while adopting the navigation agreed below.

## Developer handover

### Pull and run — 12 December 2026

Use the `main` branch of `Yello-Energy-Group/accounting-crm`. From an existing checkout, run `git pull --ff-only origin main`, then `node scripts/serve.mjs`. Open `http://127.0.0.1:4173/#accounts`. The Account guide is at `#accounts/guide`, Running Cost at `#running`, Active Inventory at `#activeinventory` and Supplier Directory at `#supplierdirectory`.

The code and handover are shared on GitHub. Finance and inventory records stay in the recording browser. For a fresh browser, use Catalogue Review → Import register data with the private finance register file to load both COA and Running Cost. Use Catalogue Review for the private inventory imports as well. Obtain those files separately from Vick. Importing a fresh finance snapshot replaces local edits, so review changes before importing.

Source Control → Document Library is the team's index for SKU ranges, adding a product and the CEC panel, inverter and battery lists. Keep the reference files in CRM Library Data on Drive. The Excel lists are dated snapshots. Check the regulator for newer editions.

### Inventory Items and Running Cost registers — 12 December 2026

- Edit entry, Add supplier and Add product require Review details followed by Confirm save. Back to edit keeps the draft, and Cancel discards it. Apply this rule to catalogue review and active product edits as well.

- Inventory Items groups Edit entry, Add supplier and Add product above the register. Catalogue Review holds the manual JSON import. Prepaid & Credit Inventory has its own sidebar link below Inventory Management, outside every dropdown. It reads receipt batches and evidenced payments. Record original funding, agreed terms and payment method at receipt. Advances awaiting delivery are separate from on-hand stock.
- Prepaid & Credit Inventory contains Supplier Accounts for OSW - Yello, OSW - Assets, Solar Juice, Go Solar, Electricals and Hardware. The two OSW accounts refer to the same supplier directory record. Electricals and Hardware await supplier assignment. Accounting references, statements, balances and terms remain pending.

- Give the four Record history columns equal widths. Existing register rows with no creation date use 12 December 2026. New catalogue rows use their first import date and keep it on repeat imports. Approval is recorded separately.

- Use compact product names in the front register. Show size, phase and variant once, keep the full source name searchable and wrap longer names within the frozen column. Use the CEC date for the matched model. A battery system listing requires the matching configuration.

- Inventory Items opens on All dates. Clear restores All dates so earlier and undated products remain visible. Running Cost opens on the current Sydney month and year. Inventory alerts stay visible independently of period filters for verified stock below minimum and warehouse material within three calendar months of a known batch or CEC expiry.
- Show Yello Energy Group as supplier while stock is physically held. Retain receipt suppliers and original purchase records. Purchase orders for lines within two calendar months of a known supplier batch or CEC expiry require a named management approver. Alerts and approval capture operate in the browser workspace.
- Keep Manufacturer and Exact model right-aligned in CEC details before Record history. Exact model uses the verified model where available and otherwise displays the supplier model. Omit the separate Product model column from the register.

- Orange highlighting in the inventory workbook means Vick has approved that entry. Track CEC product listing separately using the official model lists.

- In the Inventory Items dashboard and category selector, show All first, then Panels, Hybrid inverters and Grid-tied inverters. Follow the workbook’s locked SKU range order for the remaining categories.

- Record history shows SKU status. Active and Dead use the existing stock policy flag for obsolete items. Set the status when creating or editing a product. Catalogue rows awaiting creation show a dash. A SKU’s status does not change its quantity or historical records.

- The Inventory Items dashboard shows All and a clickable count per product category. Count distinct register items, including items awaiting review. Clicking a category immediately filters the register and updates its category selector. Search and period filters still apply.

- Inventory Items uses two header rows. Group columns under Product details, Specifications, Supplier and pricing, Stock position, CEC details and Record history. Keep the top scrollbar in sync with the table. Freeze Product name, Status and Category through horizontal scrolling.
- Highlight Status, Category, Series, Size, Phase type, SKU status and Supplier with pale burgundy boxes. Use one text size, equal box heights and similar widths, with room for model codes. Align stock quantities in equal-width columns. Use sentence case for ordinary labels and preserve brand names, units and codes.

- Inventory Items shows one row per locked SKU. Select the product name to review a catalogue item or open an active item's record. Keep every supplier source row in Catalogue Review. A locked SKU identifies the product. Opening quantities still require an approved stocktake or a recorded receipt.
- Running Cost lists the source budget items. Select an expense name for its read-only details. Weekly and monthly figures are separate budget views. Actual spending, comparable-week alerts and approval history remain pending.
- Sales Matrix is a sidebar group with separate boards for Pricelist, GP Calculation, Sales Targets and Commissions. The Direct Cost - install register sits in Pricelist and reads employee, contractor and electrician entries from Running Cost using the existing Direct Cost classification. Rep target measures and amounts, commission eligibility and payout timing remain pending.
- Both registers use the Fields Build layout and keep imported records in the current browser. Load the private catalogue and finance register file through Catalogue Review. Keep both files outside GitHub. Refreshes from Google Sheets are manual.

### Shared CRM design rules — locked 12 December 2026

Follow Work Management’s Grid Management register and its shared display standards. The local Work Management file `docs/CRM-STANDARDS.md` and the 4 December handover include visual rules beyond the GitHub copy. Use the [Fields Build design section](https://docs.google.com/spreadsheets/d/1Sy3fvPywsgzDAr2Og-ZrCSCeu3j3oV7qCYBDQ43WGA4/edit#gid=1771086953&range=C38:F42) for Accounting’s board layout.

- Use the same layout for Running Cost and Inventory. Show the hero header and related tabs, dashboard, search controls and front register in that order. Keep the approved Accounting burgundy palette, warm-white workspace and Barlow typography.
- Use consistent type sizes and corner radii by role. Centre panel, KPI and column headings and filter labels. Give KPI cards equal dimensions and a centred value. Counts reflect applied filters and missing values stay visibly pending.
- Show All first where it applies. Submit applies the displayed selection and Clear restores defaults. Use Australia/Sydney dates, full month names and current year first, then past years descending and future years ascending through at least 2030.
- Keep the linked product or expense name first, light horizontal and vertical grid lines, compact single-line records and horizontal scrolling. Show workflow status with text as well as colour. Front-register status reflects the underlying record.
- Inside a record, place the section menu and summary on the left and work and actions on the right. Stack the menu first on phones. Keep notes below their section with author and timestamp, newest first.
- Fields Build now lists In Hand, Reserved, Sold, Balance and SKU Code for Inventory. These labels do not change the agreed stock calculations. This handover locks the design for implementation.

### Visible sidebar — 30 November 2026

Use “Accounting CRM - YEG” as the sidebar brand.

Use burgundy #741F3B for the sidebar, deep wine #390E1B for the selected board, white text and a warm-white #FAF7F6 workspace. Use Barlow with 16 px sidebar labels, semibold section names and single-line board links. Size the sidebar to fit the longest label.
Keep section rows compact, with 6 px between each icon and label and 2 px between dropdowns.

Show Business Overview, Forecast Control and Source Control, followed by a fourth top-level tab, Inventory Management (added 11 December 2026). Inventory Management opens Inventory Items and lists the agreed inventory boards. Each sidebar dropdown lists its boards. Open one dropdown at a time. During shell review, every internal page has a blank main panel, including inventory and legacy links. Selecting a board updates the breadcrumb and active navigation. Resume page content only when Vick requests it. Preserve workflows and saved data.

Keep agreed rules, current status and pending decisions in this file as each section is reviewed.

## Management Accounting and Source Management — 29 November 2026

This agreement supersedes earlier navigation placements and the combined Sales & Installation Performance board. See [Management Accounting specification](docs/management-accounting.md).

- Keep six expandable sidebar sections: Business Overview, Work Files, Management Accounting, Source Management, Inventory Control, Review & Month End. Management Accounting has three separate boards: Sales Profit Forecast; Monthly Profit & Loss; Break-even & Sales Targets. Weekly/Monthly views are related tabs within the profit boards. Preserve old target, profit and month-end links and all stored data.
- Source Management contains Chart of Accounts, Running Cost, Bank Statement Review and Source Documents. Moving the Running Cost link must not move or duplicate its records. Bank statement tallying is planned management review, not a replacement official bank reconciliation or ledger. No actual imports or integrations in this shell step.
- Management formulas: Total Sales Price minus Direct Cost equals Gross Profit; Gross Profit minus Operating Cost equals Net Profit. Label management net profit before income tax. Review all relevant period expenses and classification before treating it as final. Never subtract the same cost as both direct and operating. Running Cost is a budget/source register, not an extra expense on top of actual expenses.
- Sales Profit Forecast reads Work Management → Sales Management. It compares estimated job GP with the period's operating-cost budget to show forecast net profit/shortfall from booked sales. This is a planning scenario, not actual earned period profit. Preserve sales dates and expected installation dates.
- Monthly Profit & Loss reads Work Management → Job Management, with reviewed revenue and matched job/period costs. Installation alone does not confirm all income recognition or cost completeness. Partial installations require an explicit valuation rule; no automatic full-order revenue. Sales and installation views must not double-count an order.
- Preserve Original Estimate, Latest Forecast, Actual and Difference. Latest Forecast combines known actuals plus remaining estimates, replacing each estimate once. Show missing actuals as Pending; mark incomplete results provisional. Finalise through Month End only after completeness and review. Changes after closing need a recorded revision, not silent overwrite.
- Track weekly/monthly sales and install counts, value, GP, GP %, net profit, net margin, median sales price, average sales price, GP per order/install, cost coverage, target variances and break-even gaps. Treat “Mediam” as median (middle order price), display average separately; confirm pricing scope before implementation. Never substitute median for average in revenue/count mathematics. Compare matching cohorts, units, periods and tax basis; do not spread overhead once per job and then subtract it again at period level.
- Break-even & Sales Targets retains the existing targets/calculation/projections routes. Set desired net profit, cost budget, sales/installation volume and margin guardrails; prepare approved, versioned targets for Sales CRM. Handover is a shell only, not connected or sent. Account for sales-to-install lead times so booked targets do not imply immediate realised profit.
- Break-even uses contribution (sales less variable costs) to cover fixed costs. Direct/operating and fixed/variable are different classifications. Do not substitute GP % for contribution % without reviewing costs. Required sales = (fixed costs + desired pre-tax profit) / contribution ratio, with a valid positive denominator. Counts round up; product mix, margin assumptions and capacity must be explicit. Better margins can reduce required sales/install counts; raw turnover targets alone are insufficient.
- Next review: revise direct versus operating cost mapping with Vick using the locked Chart of Accounts, then review fixed/variable behaviour. Do not change account codes or silently classify costs now. Keep weekly Running Cost notification rules below mandatory.
- This step is a local, structure-only implementation and GitHub handover. No financial calculations, source data uploads, bank feed, CRM connection, scheduled alerts or deployment is implied. Keep commercial bank/accounting records outside tracked assets.

## Chart of Accounts

The register opens on All and filters by the classifications in the imported COA. Show Total Cash with Revenue. Right-align the Category description and Bank transaction examples headings and entries.
The Account guide tab reads head numbers and descriptions from the same imported register. Keep its plain-English classification and reporting notes alongside that lookup.

Running Cost entries have an Edit button. Review the current and proposed values, then confirm the save. Changing the annual budget updates the monthly and weekly equivalents. Edits are saved in this browser.

### Running Cost review and new-entry tally contract — 29 November 2026

- Live Heads/Running Cost review is documented in [Source tally rules](docs/source-tally-rules.md). The initial review was read-only; subsequent owner-approved changes are listed below. The source already has Direct/Operating classification; do not treat it as missing or all overhead. Keep it separate from Fixed/Variable, Frequency and budget confidence. Existing locked codes remain unchanged.
- Owner decisions applied after the initial review: Rep Commissions → Direct Cost; Material → one existing head 240 with client-level cost attribution; Grid/CER/NETCC → Operating under existing source grouping (no optional Rebate Cost head created); HCF → Insurance. Loan lines → Suspense pending lender statements; keep full cash commitments and provisional profit, not zero expense. Do not reopen these agreed classifications as unresolved.
- Wages/classifications remain accepted and unchanged. Vick will identify super payments recorded as paid Yello Marketing during later reconciliation. Match only identified transactions and employee records; do not auto-classify every Yello Marketing payment or count super twice.
- Vick approved ASIC within Taxation. Added ASIC Fees 874 under that parent to live Heads; existing locked codes unchanged. ASIC remains an Operating fee expense for GP/net-profit reporting, unlike PAYG/GST/company-tax settlements. Reporting treatment is independent of parent-group label.
- Remaining points: mixed-period Final Total; separate Purchase line still unclassified; invoice/job matching and duplicate prevention; prepaid coverage dates; loan statements and later employee/source identity matching. No source amount/budget formula was changed in this decision pass.
- Never use the source mixed-period Final Total: it adds annual, monthly and weekly equivalents. Use one reporting basis and source control at a time. Commercial totals and detailed row review remain outside GitHub. Bank statements were not individually re-tallied in this review.
- Match expense lines to approved heads and original documents, with stable party/job/coverage identifiers, explicit tax basis and split totals. Ranges are parent groups, not invented child codes. Do not duplicate invoices via bank settlements, allowances via actual job costs, stock purchases via issues, or wage packages via repeated super/PAYGW payments.
- Every future import/manual entry must flag unknown parties, unmatched heads, conflicting treatment, new recurring commitments or missing evidence into New Entry Review. A new merchant does not automatically need a new head. Preserve unresolved amounts/completeness; no silent zero or invented classification. Finalisation requires resolved source controls and reviewed costs.
- Record new-entry reviewer/status, source link, proposed mapping, reason and effective version. Vick approves new heads/changed locked codes. Add a recurring-cost budget only after checking existing coverage. Apply approved mapping/reprocessing once and retain history. New-entry notifications are specified, not active; preserve the separate weekly Running Cost change notification rule.
- Follow the current owner decisions in Source tally rules. Later reconciliation/identity review remains pending where noted. The Approved Heads / New Entry Review UI remains shell only; the live source changes above do not implement imports or calculations.

**Locked on 29 November 2026.** Vick and Patrick can track changes to this section in GitHub. The approved list of heads and individual entries is in the [Heads sheet](https://docs.google.com/spreadsheets/d/1GikQ58TvYpERoebWlcBsmtScVWOTL3iRn38ic6qOIPo/edit#gid=0).

### Hard rules

- Use the heads from the two tallied BAS quarters with Vick’s corrections. Get Vick’s approval before adding heads or changing locked codes.
- Give each active entry one unique code and one row under its parent. Identify it by parent and code. Row numbers can change.
- Start classifications on round hundreds. Revenue uses 100–199, Expenses 200–699, Liabilities 700–899 and Owner Equity 900–999. Aim to stay below 1000. The highest allocated number is 920.
- Keep all Direct Cost entries together under 200–349. Suppliers belongs here once. Match supplier payments to the original bill so each job cost is counted once.
- Show commissions by rep, job labour by electrician or technician, and wages and super separately by employee.

### Income receipts

Under Income (100–125), OFP Income (101), Extra Income (102) and Other Income (103) each have two receipt methods: Cash and Bank. Assign each receipt to one income type and one method. At Income, sum the three Cash subtotals and the three Bank subtotals for the same period. Total receipts equals total Cash plus total Bank. A later deposit of cash already received is an internal transfer. Margin reports use the earned income record. Defer GST rules and mapping for income receipts until a later review.

### Locked entries

| Head or group | Codes and entries |
|---|---|
| Income 100–125 | 101 OFP Income, 102 Extra Income, 103 Other Income |
| STC Income 131–160 | 132 STC Supplier, 133 STC Yello |
| Direct Cost → 201 Suppliers | 202 OSW, 203 Achievers, 204 Solar Juice, 205 Go Solar, 206 Energy Spurt, 207 Solmart, 208 Sol Distribution, 215 CES, 216 Maxel, 217 NES, 225 Cables, 240 Material |
| Electricians and Technicians 250–269 | 250 Matt, 251 Scott, 252 James |
| Rep Commissions 270–289 | 270 Nathan, 271 Jack, 272 Phillip, 273 Jaya, 274 Vick, 275 Frank, 276 Sam, 277 Reginald |
| Equipment Hire 290–309 | 290 covers all equipment hired for a job, including scissor lifts |
| Reserved ranges | 310–329 for future cable entries and 330–349 for future material entries. Active codes are 225 and 240 under Suppliers. |
| Contractor 350–369 | General operating support. Job-specific electrician and technician invoices go under Direct Cost. |
| Employees 370–414 | Wage/super code pairs are Anil 371/386, Venus 372/387, Vick 373/388, Reginald 374/389, Jaya 375/390, Frank 376/391 and Noor 377/392. |
| Business Loans 820–869 | Match repayments to lender records and split principal, interest and fees. |
| Taxation 870–894 | 871 PAYG Tax, 872 GST Tax, 873 Company Tax |
| Taxation fee entry approved after review | 874 ASIC Fees; operating expense treatment under Taxation grouping |

**Handover status.** The operational structure is agreed. Ledger and liability mapping is deferred. When that work starts, reference the existing entries. Gimbla or Xero holds the official ledger codes. The 700–799 block is available for future use.

## Inventory Management — 11 December 2026

### Inventory purpose and purchasing categories — 17 December 2026

- Inventory exists to protect the money invested in material, move it through the warehouse quickly and support profitable sales and timely installations. Track what comes in and goes out, the physical location and movement history, the value of stock held, the quantity committed to each job and what has been dispatched. Use approved counts and receipt evidence to verify quantity. Track loss, damage, expiry, returns and write-offs through resolution.
- Separate purchasing by purpose. **Bulk purchases** build warehouse stock for future sales and installations. A buying opportunity can secure scarce supplier stock, protect availability, or support Sales with faster fulfilment. Track what was received, sold, allocated, available and still held by value. The team chooses when and how much to buy.
- **Client purchases and allocations** start from a named client and job with a required quantity. The same client can have several orders. Check suitable available Yello stock first and reserve what is available. Raise a client-linked supplier PO for the shortfall and carry it through Work Management approval. Keep the warehouse allocation and each supplier PO linked to the original job. Show required, allocated, on order, dispatched and outstanding quantities for the job. A warehouse allocation can fulfil the entire requirement without a supplier purchase.
- Keep a purchase's original purpose visible in Purchasing & Receiving. Subsequent job allocations do not reclassify the original bulk purchase. The final register layout and filters for the two categories are subject to Vick's review before implementation.
- The CRM raises low-stock alerts using the agreed minimum and shows current available stock, job commitments and confirmed incoming quantities. Buying and stocking decisions belong to the team. The system supplies stock information and threshold alerts. Purchase suggestions, purchase quantities and automated buying are outside this requirement.

### SKU codes locked by Vick — 12 December 2026

The inventory supplier directory includes OSW, Energy Spurt, Solar Juice, Go Solar and Sol Distribution. CES, Maxel and NES each supply both Electricals and Roofing Material. Use one record per supplier across categories. Next review is the minimum-quantity trigger.

Add product assigns the next unused number in the selected category on save. The SKU field is read-only. Catalogue Review uses the existing locked number when available. Keep active and dead SKU numbers reserved.

Use the [SKU Code register](https://docs.google.com/spreadsheets/d/1Sy3fvPywsgzDAr2Og-ZrCSCeu3j3oV7qCYBDQ43WGA4/edit#gid=0) for the 275 approved product identifiers. Each product has one row with its name, numeric SKU and a separate model number column. Each category reserves 500 numbers. Keep assigned codes stable and use the next unused number in the category for new products. Get Vick’s approval before changing an assigned code or range.

Use Hybrid Inverters and Grid Tied Inverter as the two inverter headings. Keep Gateway & Smart Meters together. Preserve the gaps left by the category mergers. The lock applies to product identification. Opening quantities still require an approved stocktake or receipt. The sheet and browser catalogue are currently separate.

Inventory Items has two visible tabs: Inventory Items and Active Inventory. Catalogue Review remains available by direct link. Active Inventory shows one row per SKU once a purchase receipt is recorded, including credit and partial receipts. Show lifetime received, current on hand and available, including sold-out SKUs.

Purchasing & Receiving sits directly below Inventory Items, followed by Stock Overview & Stocktake. Supplier Directory is the last board in Inventory Management. Keep supplier contacts, categories, terms and lead times there. Review open purchase orders in Purchasing & Receiving.

Add supplier offers four categories: Panels, Inverters, Racking and Smart Meters. A supplier can cover multiple categories. Review the selection before confirming the save.

**Build handover.** The four Inventory Management boards are active. Financial pages remain in shell review. Inventory Items opens each SKU's Backend for edits, stock policy and movement history. Use Catalogue Review to load the private review file. Never commit catalogue rows or warehouse evidence.

Stocktake approval updates the front register. Purchasing records the supplier sales order before Yello confirmation, supports partial receipts, supplier follow-up, original funding terms, evidenced payments and prepayments. Buying Planner reports dispatched units, returns and net units over the selected period. Record signed-slip and material-photo references at handover. Scanning stays locked. Work Management PO generation and Gmail conversations await integration. Inventory and attachments currently live in the recording browser.

**Locked operating rules.** The inventory flow and seven requirements below, including the four corrected stocktake reasons, are agreed. Inventory Items will show current quantity on hand on the front register. Each item has a Backend action for product edits, stock movements and update history. Quantity on hand is calculated and read-only. Reservations affect availability. Physically present broken stock counts as on hand and blocked until it leaves or is written off.

**Front register field review.** Use the nine source fields on Inventory - New: Category, Size Explain, Brand of Products, Series, Model Name, Supplier, Price, Cents per Watt and Update Date. Preserve the source price and date as supplier reference information. Link supplier offers to one reviewed SKU. Stage incomplete lines for review. Catalogue entries have no opening quantity; show Pending stocktake until the opening count is verified, including a verified zero. Register column placement is proposed for owner review before implementation.

The CRM owns the stock register, quantities, batch costs, inventory valuation reports and stocktake history. The accounting system holds the general ledger. Reconcile aggregate inventory and cost-of-sales figures later without maintaining a second item register. The approved flow is check stock, buy, receive, reserve, pick and dispatch.

- Inventory Items owns product details and read-only on-hand quantities. Stock Overview & Stocktake is one separate board with two tabs. Stock Overview shows recorded stock. Stocktake is the end-of-month physical count. Record the expected and counted quantities, variance, reason, explanation, supporting evidence, person who counted and reviewer. A draft cannot change on-hand stock. An approved adjustment posts once and updates the register. Keep count and correction history. Purchasing & Receiving and Job Allocation & Dispatch remain separate boards. During shell review show the tab navigation only.
- Creating a product creates a SKU with zero stock. Calculate quantity from evidenced movements. Counted quantities are observations. Approved adjustments post once and preserve the original count.
- Report dispatched units sold per SKU for the selected period, with returns and net units visible. Show last sale, days held, remaining quantity and cost. Flag slow or inactive stock for a specials review. Leave thresholds and discount decisions to Vick.
- Provide optional barcode scanning, locked by default until Vick enables it. Manual SKU selection, quantity entry and evidence remain available.
- Track supplier funding per receipt or batch, separately from physical status. Show bought-outright and bought-on-credit lists. Track paid, part-paid and outstanding amounts separately so a settled credit purchase retains its original terms. Show outstanding prepayments before receipt separately from stock on hand. Show remaining on-hand cost, cash invested and days held by funding group. Link payment evidence and mark unknown splits pending.
- Broken stock is blocked immediately. Record SKU, batch, quantity, reporter, custodian, reason and evidence. Track supplier replacement claim or approved write-off. Link replacement receipt to the claim and prevent counting the original and replacement as usable stock together.
- Stocktake reasons are Missing (confirmed theft), Broken (damaged stock), Human Error (a person missed or misassigned an allocation) and System Error (a verified software or processing fault, such as a duplicated movement). Keep unexplained differences open until evidence establishes the cause.
- Link each correction to its original record and preserve the reason, evidence and resolution. If stock was already issued, correcting its job allocation changes only the job link. Reverse a verified duplicate movement once. A stocktake correction must never create a sale or revenue.
- Store expiry on each applicable receipt batch because the same SKU can arrive with different dates. Show days to expiry and sellable quantity by batch for sales planning. Flag near-expiry stock for specials and block expired batches from ordinary allocation. Physical FIFO applies among eligible stock. Any earliest-expiry-first rule requires a separate decision.

### Purchasing, warehouse receipt and job handover — 11 December 2026

#### Register layout and connections — 13 December 2026

- Purchasing & Receiving opens with the hero banner, then the order dashboard, search and filters, and the front register. Design for 20–40 concurrent orders. Keep one compact row per original PO, including jobs and bulk replenishment, with the overall fulfilment status, received-line progress and next expected arrival. Supplier splits stay inside the original PO. Search by PO, supplier, job or material. Keep stage filters and the register header usable while scrolling.
- Show the client name and PO number together as the first clickable field, for example `John Smith PO - 1213`. Use the existing job or replenishment purpose for older orders without a separate client name. Open a dedicated PO detail page with item-level progress bars and tabs for sourcing, supplier purchases and their actions, activity history, and receipts and warehouse locations. Record workflow changes in the detail page and derive the front register status from the same saved order. Retain the approved purchasing sequence and evidence rules below.
- Work Management owns PO creation and approval. Import the approved original PO and job references and match subsequent updates to that original record. Purchasing & Receiving owns sourcing, shipment and warehouse receipt records. Link each supplier purchase, invoice, payment and receipt to the original PO and applicable lines.
- Prepaid & Credit Inventory is the supplier finance workspace. Keep supplier account records, statements and accounts-payable reconciliation there, linked to the supplier purchases, invoices, evidence, payments and receipts. Reuse Supplier Directory identities. Track prepaid advances separately from stock, and reconcile credit and overdue payments to the specific supplier invoices they settle. Match payable balances to evidenced supplier invoices, statements and the accounting source. Open POs and expected stock do not create a payable. The live Work Management and supplier finance connections are planned.

#### Approved PO, shipment and escalation workflow

- Use this front register column order: Client Name, Status, PO Number, Supplier, Stock Type, Order Start Date, Order End Date, Creation Date and Last Update. Link the PO Number to its detail. Show the confirmed client name from Work Management. Keep the order's source start and end dates separate from expected shipment arrival. Show a dash if a source date is missing.
- The front register status labels are New Order, Match Order, Order Locked, Packing Slip, Order in Transit, Order Received and Inventory Matched. Only show Inventory Matched after stock has been explicitly matched. Keep partial quantities, shipment details and exceptions on the order page. Stock Type is Prepaid or Ordered. A payment against an older invoice to release an order does not make the new PO prepaid.

- Start with the accounts manager's approved Work Management PO. Keep the original client, job, lines and approval fields with the order. For local exchange, Import approved PO accepts `work-management-purchase-v1` JSON with `reference`, `client`, `job`, local supplier ID `supplier`, `fulfilment`, optional `expected`, a positive integer `revision`, `approval` with `status: Approved`, `reference` and approver, and `lines` containing `sku`, `quantity` and `price`. Retain the full approved export and link later revisions for review. A supplier switch requires the approval reference for the alternate purchase.
- Record when each supplier PO is sent and retain the supplier reply, Sales Order, Invoice and Packing Slip as independent records. Choose the original supplier, another approved supplier or available Yello stock per item. Yello allocations use the normal warehouse packing and dispatch process. Track evidenced payments against older invoices separately from prepayments on the new PO.
- Use Incoming & In Transit for individual shipments and pickups. Record quantities, transport, consignment, tracking, warehouse destination, ETA, follow-up owner and updates. Record a signature or signed delivery reference and evidence at receipt. Arrival and booking transport leave warehouse quantity unchanged until receipt is confirmed.
- Escalate missing, broken, supplier returns and dead-on-arrival material against the supplier purchase and item. Record quantity, owner, next follow-up date and evidence. For broken and DOA units, block the physical batch. Link supplier returns to the posted stock movement. Resolve only evidenced quantities, retain an open balance for partial resolutions, and link posted replacements or supplier invoice credit references.

- Chase outstanding material from Inventory Management → Purchasing & Receiving. On the affected purchase order or delivery line, the team can see what is outstanding, who is chasing it, the next follow-up date and the supplier’s latest response. Plan a Gmail connection so staff can send follow-ups and read linked replies from that record. A supplier’s reply updates the follow-up history. Warehouse quantities change only when the corresponding stock movement is recorded.

- Work Management CRM will generate the Yello Purchase Order automatically. Link its original PO and job references to the purchasing record. Repeated imports must update the same order. Show bulk-replenishment purchases separately from job purchases. The integration is planned.
- After the approved PO arrives and before confirming a supplier Sales Order, source materials line by line. Show a sourcing list next to each PO item. Record the suppliers contacted, their available quantities, expected pickup or delivery, who confirmed availability and when, and how it was confirmed (email, phone or supplier portal, with a thread, quote or call-note reference). Show confirmed, partly available, backordered, unavailable and still to source quantities. Choose the supplier and quantity to order for each line. If the original supplier cannot fill it, link any approved supplier change or split back to the original Work Management PO line and keep the unsourced quantity visible.
- Record the Supplier Sales Order against the PO. Yello checks items, quantities, prices and delivery arrangements, then records its own order confirmation with who confirmed and when. If the supplier provided a quote, retain it as supporting evidence.
- Retain five separately identifiable documents: Yello Purchase Order, Supplier Sales Order, Supplier Sales Invoice, Supplier Packing Slip and Supplier Delivery Slip. The supplier provides the invoice and packing slip at pickup or delivery. The delivery slip records arrival at the warehouse. Link documents to the relevant order and delivery, including partial deliveries.
- At arrival, the receiver compares the physical items with the confirmed order and supplier packing slip. Record date, receiver and actual quantities per SKU and batch. Receipt posts once. Missing or delayed units stay outstanding. Physically received broken units are on hand and blocked. For stock collected from a supplier, record collection separately from arrival at the warehouse.
- Keep missing quantities, broken items and delivery delays on the purchasing record. For each issue record affected order lines, quantity, expected date, what happened, notes and photos, escalation owner, follow-up date and status. Retain dated updates through resolution or supplier replacement. A supplier short-delivery is a purchasing discrepancy, distinct from the Missing (confirmed theft) stocktake reason.
- Keep a dated activity history on each PO line from approval and import through sourcing, supplier Sales Order and Yello confirmation, payment or release, invoice, dispatch or collection, delays and exceptions, warehouse arrival, count and acceptance. Record who acted, which quantities were affected and the relevant email, document, photo or transaction reference. Order-level events should appear on their affected lines. Retain past entries when details change.
- Record a warehouse location reference when accepting each received batch. A short reference such as an aisle, rack, bin or marked floor area is enough. Attach a location photo if it helps staff find the material. If a receipt is split across locations, record the quantity and reference at each location. Show these references from both the PO line and the received batch.
- Keep both outbound documents on the job. The Yello Packing Slip tells the warehouse what to prepare. The Yello Dispatch Slip records what was actually handed over, the releasing team member, receiving electrician or collector, quantities, time, signed acknowledgement and photo of the material. Deduct once at handover. Record customer delivery confirmation separately where applicable.

## Inventory requirements agreed with the user, 3 November 2026

- Inventory is product-generic, not tied to solar industry. Product group/category, brand, exact model, unique SKU, barcode, unit and supplier are separate fields. Include small materials, consumables and packaging/unit conversions where configured.
- One Stock & Demand Overview must show on-hand, blocked, confirmed sales outstanding, unsold rep reservations, available, incoming, minimum, target and shortages by exact product, with category/brand filters and drill-down to source records. Historical dispatched sales must never be subtracted twice.
- Orders contain multiple categories/SKUs. Sales CRM provides major items; warehouse staff can add small materials. Confirmed sales automatically allocate oldest eligible receipt batches (physical FIFO), with first-confirmed-order priority. Reservations do not reduce on-hand; dispatch does. Partial allocation must show explicit shortages/backorders. No double allocation or negative stock.
- Rep holds can precede a sale; capture rep, opportunity, quantity, reason and expiry. Convert a hold to a confirmed sales allocation rather than reserving twice. Release expired/cancelled holds. Flag low-stock and obsolete products; require a recorded approval for exceptions.
- Follow the purchasing sequence agreed on 11 December above. Review SKU/specification, quantity, unit, price, freight/tax, substitutions and delivery before Yello confirms the supplier sales order. A supplier sales order alone cannot increase on-hand stock.
- Purchases may replenish bulk stock or supply a specific job. Check available and incoming quantities before buying. Support partial receipts and shortages. Incoming counts only outstanding confirmed supplier orders. The agreed minimum available stock triggers a low-stock alert. The team decides whether, when and how much to order.
- Supplier packing slip is required for receipt. Quantity entry and photos are the preferred current method; optional barcode/serial scanning must be possible. Record receiver, date, supplier, actual quantities, accepted/damaged items, location and evidence. Track serial uniqueness across receipts and prevent duplicate document processing.
- Warehouse jobs: reserve -> generate warehouse packing slip -> pick/prepare -> Ready for Dispatch -> generate dispatch slip for pallet and pickup tray -> record collector/releaser/time/evidence -> Collected or Dispatched -> delivery confirmation. Supplier packing slips, our packing slips and dispatch slips are distinct documents. Do not mark a pickup as customer delivery without confirmation.
- Quick Material Issue must allow fast morning pickups without overseas accountants. Capture taker, releaser, item, quantity, job or Pending Allocation, timestamp and evidence. Deduct once immediately. Assign a missing job later without another deduction. Unknown items go to an explicit exception record pending identification; resolve against the correct SKU once.
- Customer/supplier returns, damage, losses and write-offs need linked records, evidence, reason and responsible person. Damaged stock is blocked first; write-off is separate approval. Corrections use reversing movements rather than deleting history.
- Initial stocktake establishes verified opening balances. Monthly stocktakes/cycle counts compare physical count with recorded quantities; record discrepancies, evidence and approval before adjustments. Adjustments cannot consume stock already allocated without explicit resolution.
- Show historical dispatched demand, outstanding confirmed sales, rep holds, incoming dates, shortages, ageing or obsolete stock, purchasing history and supplier offers as information for the team. Distinguish firm from possible demand and keep quantities in their own units. Follow the alert-only purchasing rule above.
- Every movement has a unique document reference, product, batch/location, actor, timestamp, reason and evidence. No material should leave without dispatch or Quick Material Issue. Browser-only controls cannot physically enforce warehouse handover or provide secure multi-user approval.
- Physical FIFO allocation does not silently change the accounting valuation policy. Inventory valuation and COGS must later reconcile to the chosen accounting system without duplicate posting.

## Layout preference confirmed during implementation

Keep inventory information compact and in one row wherever possible. One product/order/receipt per table row; avoid growing cards or stacking actions and metadata into tall records. Use inline summary counts and detail views for long order lists, horizontally scrollable navigation/tables where needed, and compact metric strips. Forms can group related inputs side by side on desktop and reflow on phones.

Readability takes priority over fitting more columns onscreen. The user could not read the original small fonts: use about 15–16 px for table content and navigation, at least 14 px for secondary labels, and allow horizontal scrolling instead of shrinking text. Keep the single-row record layout.

## Current architecture and delivery

## Inventory Management activation — 18 November 2026

- User asked to build Inventory Management first. Inventory Control boards now use the working warehouse UI; all financial sections remain structure-only. Preserve the six-heading dropdown navigation and compact, readable rows.
- Active warehouse data uses a separate browser-local key `accounting-crm-inventory-v1`. New workspaces start empty, without invented sample products or opening stock. Preserve prior financial data and legacy warehouse records; recover earlier manually edited warehouse data when present. No shared database or production permission system is implied.
- Cost Cut File in Google Drive, Inventory - New tab, is the user-identified catalogue source. Read-only inspection found 277 populated rows across 14 categories, with 48 rows missing model, supplier and price, plus one additional missing supplier. Descriptions sometimes occupy the brand column. It is a product/price list, not verified on-hand stock.
- Catalogue review imports are staged; source rows cannot create quantities. Require review of SKU/model, brand, stock unit, supplier and verified ex-GST unit cost before creating products. Do not guess missing fields or treat unverified source prices as accounting valuation costs. Opening quantities require evidenced stocktake approval or receiving.
- Commercial source data stays outside deployed assets and GitHub; deliver a local review file for browser-local loading. Do not edit the Drive source or claim continuous synchronization.

## Sales & Installation Performance shell — 29 November 2026

- Vick reports that Chart of Accounts is set and Running Cost has been uploaded. Next review is monthly sales and installed orders. Build the shell first; no calculations, imports, live connections or business data entry in this step. Keep this work local before bringing up the software.
- Add Sales & Installation Performance under Business Overview with related Sales This Month and Installed This Month views. Preserve all other boards, locked account heads and stored data.
- Show empty layouts for target, actual to date, difference, progress and forecast; counts, order values and GP; client/order rows; and outstanding installation backlog. Do not show invented numbers or imply forecasts already work.
- Sales period uses sale confirmation date; installed period uses completion date and may include earlier-month sales. Keep partial installations separate. Never add sold and installed values as separate income, or infer either from a bank receipt.
- Source confirmed by Vick: Work Management contains both Sales Management (sales data) and Job Management (installation data). This board reads those sources when integration is built; do not create duplicate sales or installation entry registers here. Link their records by a shared order reference, with exact field mapping pending review. No integration is active in this shell.
- Client Job Files supply cost breakdowns and Targets supply goals. Payment collections stay separate. Confirmed-sale criteria, partial-completion valuation, cost completeness and profit rules remain pending review before implementation.

## Hard rule: weekly Running Cost review notifications — 15 November 2026

- When Running Cost is built, every cost head/category whose weekly cost increases OR decreases compared with the previous comparable week must generate an end-of-week notification to review that head. Both directions are mandatory; do not suppress small changes with a minimum amount or percentage threshold.
- Show the head, reporting week, previous weekly cost, current weekly cost, increase/decrease and a direct link to review the head. Grouping alerts into one weekly review is allowed only if every changed head remains individually listed.
- Compare like-for-like actual weekly costs using consistent coverage/prepaid allocations, rather than treating an irregular payment date as a cost change. Keep projected-cost comparisons separate and clearly labelled.
- Missing or incomplete weeks must be marked as needing data review, never treated as zero cost or a saving. If the previous cost is zero, show the amount change without an undefined percentage.
- Use the Australia/Sydney reporting week and end-of-week boundary. Record notification/review status and avoid duplicate notifications for the same head, week and comparison revision.
- This is a mandatory future implementation requirement. Recording it here does not mean scheduled notifications are already implemented in the structure-only shell.

## Structure-only review requested 7 November 2026

- Follow-up navigation preference: each of the six sidebar headings now expands a dropdown of direct board links. Keep one section open at a time, retain an All boards link to its section index, and keep all pages structure-only. Month End, target calculation/projections and Chase Payments have direct deep links.

- Show only the structure while the user reviews navigation: six sidebar links with no expanded child menus. Section pages list their files in compact rows. Files show empty field/column layouts and only related tabs. Targets and month-end remain present.
- Do not display sample figures, saved client names, inventory quantities, transactions, documents or charts in this review mode. Preserve existing browser data; do not clear storage or delete records. The structure renderer receives no business state and makes no storage writes.
- Client work, cost work and money records are grouped within Work Files. Supplier Accounts, Supplier Price Lists and Supplier Documents remain under Inventory Control.

## Shell revision agreed 6 November 2026

- Replace the previous seven-section navigation with six clear sections: Business Overview; Work Files; Profit Margin; Targets & Projections; Inventory Control; Review & Month End. Targets and month-end functions must remain accessible.
- Business Overview contains separate Dashboard, Reports, Notifications and Tasks pages; retain Activity Logs and Red Line Tags as supporting pages.
- Work Files contains separately routed files, not a row of unrelated tabs: Client Job Files, Upcoming Clients, Client Payments, Running Cost, Operating Cost, Income, Expense, Owner Equity and Cash & Allocation. A client worksheet is the primary input location for client-linked income/direct costs; reports read these same source records.
- Only related views share tabs: Actual / Projected inside Running Cost and Operating Cost; Payment Register / Chase Payments inside Client Payments. Installation status and payment status remain independent. Payment register includes search, partial installations, paid/partial/awaiting payment and collection status including debt collection.
- Show Estimated, Actual and Difference at the top of client, cost and profit pages. Retain estimate baselines when actuals arrive; unavailable actuals/estimates must show Pending, not zero savings. Differences compare matching scopes, dates and available records and must be labelled provisional when incomplete.
- Inventory Control retains every existing warehouse workflow and adds Supplier Accounts as a separately routed shell file. No ledger-backed payable balances may be invented from purchase orders.
- Add separate Supplier Price Lists and Supplier Documents files under Inventory Control. Capture supplier, document type/reference, version, effective date and expiry; distinguish latest valid price lists from future, expired and superseded copies. Prototype attachments remain browser-local; no automatic product-price import is implied.
- This revision supersedes the prior placement of all Profit Margin/Money Data sheets as tabs under Business Overview. Keep old deep links working via route aliases and preserve stored data.

## Profit Margin and Money Data agreed 5 November 2026

- Under Business Overview, Profit Margin contains four sheets: Gross Profit, Running Cost, Operating Cost and Final Margin. Money Data contains Income, Expense and Owner Equity. Payment Chasing uses the Income balances rather than a duplicate debtor register.
- Gross Profit shows client/order, Total Income sourced from Income (OFP, STC, Extras), direct-cost columns Supplier, Wages, Comms, Electrician, Material, Total Direct Cost and GP. Capture incomplete cost status; immediate deal profit is provisional until income and costs are reviewed.
- Expense is the source for direct and operating amounts. Running Cost remains the separate recurring planning register; it is not added again to recorded operating expenses. Operating costs group by head and support weekly, fortnightly, monthly and prepaid coverage. Allocate total expense across explicit inclusive coverage dates for management reports; cash paid and expense consumed are different.
- Final Margin reports captured earned income minus direct costs and operating costs for week/month/year, before income tax. Keep expected income, earned income and receipts separate; never treat collection as another sale. Owner contributions/drawings are excluded from profit. Tax-inclusive inputs must not silently become ex-tax revenue; use explicit ex-GST management amounts.
- This remains browser-local management reporting, not a ledger or live accounting/CRM sync. Preserve old sample finance data; clearly distinguish the new captured workbook from the existing illustrative summary until a reviewed mapping replaces it.

Dependency-free ES modules in dist/, Node preview at scripts/serve.mjs, domain tests in tests/. Existing app is an owner-private Sites deployment declared in .openai/hosting.json and mirrored to GitHub Yelloenergy/accounting-crm. Follow Sites source/package/publish workflow, preserve audience, and push tested source to GitHub.

Current data is explicitly sample data in browser localStorage. Preserve/migrate existing financial and inventory data. Evidence attachments need durable browser storage for this prototype and must not be falsely described as shared/server-backed. Never claim live CRM/accounting connections, production permissions or tamper-resistant logs until implemented.

## Verification

Test meaningful inventory invariants: FIFO, hold conversion, shortages, idempotent receipts/dispatch, serial duplicates, partial receipts, reorder maths, quick-issue allocation, stocktake changes and evidence validation. Check core flows in the browser, retain existing finance tests, and document material limitations. Do not add framework/dependency complexity without need.
- Display CEC expiry dates with the full month name, such as 10 September 2027, at the same width as Record history fields.
- Edit entry opens a searchable inventory picker. Select a product by name, SKU or model before opening its edit form.

## Pricing independence
Keep CRM pricing independent of Excel and Google Sheets. Workbooks are separate recovery copies only. Do not create live links, automatic imports, exports or synchronisation. Commercial combos use local commercial PV and C&I battery records. See docs/commercial-combos.md.
