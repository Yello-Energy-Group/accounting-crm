# Source tally and new-entry review rules

Reviewed 29 November 2026 against the live Accounting CRM workbook's Heads and Running Cost tabs, then updated following Vick's explicit decisions. Commissions and Material now show Direct Cost; loan lines show Suspense pending lender statements; explanatory notes and approved Heads entry ASIC Fees 874 were added. Amounts and budget formulas were preserved. This is not a working importer. Commercial amounts and the detailed initial source-row review are retained outside GitHub.

## Owner decisions applied

- Rep commissions are Direct Cost, tallied by rep/job.
- Material stays one existing Head, 240. GP/net profit uses the cost for each client/order; do not create separate material heads by merchant or deduct the whole allowance again. The separate Purchase line remains unclassified pending clarification; it is not silently folded into Material.
- Loans await lender statements. Source Category is Suspense until principal/interest/fees can be separated. Keep the full cash commitment visible and mark profit provisional; Suspense is not zero expense.
- Existing wage classifications and amounts stay unchanged. Vick will identify super payments recorded as paid Yello Marketing during later reconciliation. That reference alone must not classify every transaction or assign it to an employee.
- Grid, CER and NETCC are Operating Costs, confirmed by owner. Keep the existing source grouping; the optional Rebate Cost group has not been created and no new rebate account code is implied.
- HCF stays Insurance / Operating Cost, confirmed by owner; do not keep asking whether it belongs to Insurance.
- ASIC goes under Taxation, as approved. Added ASIC Fees 874 beneath that parent, without changing existing codes. Its reporting treatment is Expense / Operating, distinct from PAYG/GST/company-tax payable settlements. Group placement must not remove this fee from net profit.

## Review conclusion

Running Cost already separates Category (Direct / Operating / Non-operating), Cost Type (Fixed / Variable), Cost Basis and Frequency. Preserve those distinctions. It is a combined cost/commitment budget, not a single operating-overhead total. Most parent-head matches work, but exceptions below must be resolved before a final GP/net-profit baseline or break-even target is approved.

Annual, monthly and weekly columns are alternative views of the same allowance. The source's displayed Final Total currently adds those three period totals together; it must not feed any report. The separate funded-line totals reconcile at displayed precision. This finding is recorded, not repaired in the source.

## Tally destinations

Ranges are existing parent groups, not newly allocated posting codes. Map to an existing approved individual code where available; otherwise retain the parent and request any required child entry approval. Do not select an arbitrary unused number in a range.

| Running Cost family | Heads destination | Reporting treatment and tally rule |
| --- | --- | --- |
| Warehouse rent, utilities, bins, recycling, operating forklift hire | WAREHOUSE EXPENSE 415–459 | Operating, with business purpose and coverage. Separate financed equipment/owned assets from ordinary hire. |
| Account, merchant, international, facility fees and bank interest | BANK FEES 650–679 | Operating/finance expense in the management result; retain component detail and fixed/variable behaviour. Include variable charges in contribution modelling where applicable. |
| Software subscriptions/hosting; current Grid/CER/NETCC grouping | SOFTWARE 535–569, existing source grouping retained | Operating, including Grid/CER/NETCC by owner confirmation. Prepaid coverage and source matching still apply; do not reopen the confirmed operating classification. |
| Non-job contractor support | CONTRACTOR 350–369 | Operating only for evidenced non-job support. A fixed wage/day rate does not establish whether the work is direct or operating. |
| Electrician job allowance | DIRECT COST → Electricians and Technicians 250–269 | Direct. Allocate actual invoices to job and identified electrician: Matt 250, Scott 251, James 252 where verified. Unknown electrician requires review. The budget is volume-driven, not a fixed overhead added after job GP. |
| Employee wages and employer super | Employees 370–414 → named wage/super entries | Existing source classifications accepted. Identify the Yello Marketing super payments with Vick during later reconciliation; do not duplicate super already included in a wage package. Employee identity/amount matching remains necessary then. |
| Insurance, including HCF | INSURANCE 490–509 | Operating Insurance, including HCF by owner confirmation; spread prepaid policy costs across coverage dates. |
| Loan repayments | Loan Payback 800–819 / Business Loans 820–869 | Split principal, interest and fees per lender/facility. Principal belongs to liability/cash commitments, not P&L expense. Interest/fee expense uses the reviewed finance mapping, without duplicate bank-fee recognition. |
| SEO, lead generation and advertising | MARKETING 510–534 | Operating; distinguish fixed retainers and variable acquisition costs for target calculations. |
| Tax Liability | Taxation 870–894 → PAYG 871 / GST 872 / Company Tax 873 | Split from ATO/BAS evidence. A settlement is not another expense. Company income tax is outside the before-tax net-profit result. |
| ASIC fee | Taxation → ASIC Fees 874 | Owner-approved grouping and new entry applied. Operating fee expense for management profit; not a GST/PAYG/company-tax liability settlement. |
| Rep commissions | DIRECT COST → Rep Commissions 270–289 | Source corrected to Direct Cost with owner approval. Split by rep/job, using approved 270–277 entries. Do not assume a person's support retainer is the same as job commission. |
| Supplier/job stock | DIRECT COST → 201 Suppliers → named 202–217 entries; Cables 225 / Material 240 as appropriate | The allowance is a direct-cost forecast, not actual COGS. Match actual stock cost to issued/earned jobs. Do not expense bulk purchases and issued stock twice, or add the forecast allowance to matched job actuals. |
| Material | Existing Material 240 | One account head, classified Direct. Attribute actual material to each client/order for GP/net profit. Do not split the head into merchant categories or add the allowance again. Check original documents for duplication. |
| Purchase | Destination still pending | Separate source line still has a blank classification. Establish what it covers and whether it overlaps Material; do not silently merge, duplicate or treat it as zero. |
| Fuel, tolls, travel and vehicle running costs | FUEL AND TRAVEL 460–489 | Source operating default; identify any supported direct-job portion and business/private split. Do not post both portions as the full amount. |
| Staff amenities | STAFF AMENITIES 600–619 | Operating with evidence, no duplicate grocery entry from Material/Purchase. |
| Training and courses | TRAINING COURSE 620–649 | Operating with provider/course evidence. Avoid duplicating an amount already in a contractor allowance. |
| Client refunds | CLIENT REFUND 161–170, linked to original transaction | No separate running-cost allowance. Earned-sale credits reduce revenue; unearned deposit refunds reverse deposit liability as applicable. Neither creates an additional operating expense. |

## Identity, coverage and completeness exceptions

- Confirm Running Cost names against the approved employee directory. Anil, Reginald, Frank and Noor have corresponding named entries; full-name identity should be verified. VINUS PATEL must not become Venus by an unapproved spelling guess. VINOD NEGI must not automatically become Vick. CHAMATH UKWATTE has no established named employee entry in the inspected Heads. Missing employees need Vick's approval before a new code is assigned.
- Frank's source formula explicitly includes wages plus employer super. Confirm the composition of other annual wage allowances before splitting. Gross wages, net bank pay, withholding settlement and employer super are different records, not additive wage payments.
- Four ANGEL FINANCE rows require distinct facility/asset references. Similar labels and amounts do not prove duplicate repayments. Confirm any ANGEL/Angle alias against lender documents.
- Fixed/Variable is independent of Direct/Operating. Fixed direct payroll must remain fixed in break-even modelling; per-job stock/commission/labour should flex with the relevant volume. Mixed costs may need an evidenced split.
- Annual / 12 and annual / 52 are planning equivalents. Actual period costs use coverage dates, including prepaid consumption; do not infer actual calendar-week changes from normalized budgets or irregular cash payments.
- Normalize the source spelling Fornightly to Fortnightly in a reviewed import alias, while retaining raw source values. Connection flags are source metadata, not evidence of an active connection.
- Average/Estimated/Accurate and Checked/Confirmed are budget metadata. They do not prove a bill was incurred, a cost was earned or a source file is complete. Actuals require underlying records.
- Bank averages and the supplier allowance use different historical periods/bases. Check source coverage, outstanding balances versus original bill costs, job attribution and current volume before using them as comparable actual costs. No bank statements were individually re-tallied in this review.
- No final revised overhead baseline is approved while these exceptions remain. Keep known amounts and unresolved exposure visible; do not silently omit unresolved costs and present an inflated profit as final.

## Entry matching contract

Every source expense line needs a stable source identifier/document reference, party, raw description, source amount and tax basis, date, approved account/parent, treatment, behaviour, job or explicit overhead designation, coverage, estimate/actual basis and evidence. Store the original source unchanged. Split lines carry a parent reference and must sum back to the source amount on the same tax basis.

1. Check for duplicate source line/bill/credit/payment allocation before classification. Reimporting must update/reject a duplicate, never create a second cost.
2. Match to the approved party/account rule and original supporting record. Merchant-name matches alone may suggest, but cannot prove, job cost or mixed-purpose treatment.
3. Apply Direct / Operating / Asset / Liability / Equity / Revenue adjustment separately from Fixed / Variable / Mixed. Retain the approved account codes and mark conflicts instead of overriding them.
4. Link direct costs to the job and overhead to covered periods. Match bank payments to bills/payroll/liabilities so payment is not a second expense. Match returns/credits to the original cost.
5. Apply the budget once for pending forecast costs. Replace it with reviewed actuals in the same scope. Do not add the entire Running Cost total after GP when direct costs were already deducted.
6. Reconcile classified totals plus unresolved balances and explicit non-P&L items to the source control total. Compare one period/tax basis at a time. Preserve the approved budget and mapping revision.

## New Entry Review workflow

Required future behaviour for every manual entry and each import batch:

- Trigger review for an unknown party/employee, missing approved account, conflicting direct/operating classification, unsupported purpose, new recurring commitment, missing coverage/tax basis, or source control discrepancy. A new merchant under an existing head need not create a new account.
- Create one deduplicated item per source entry and issue/revision. Capture source reference, party, amount, evidence, proposed existing head or new-head request, reporting treatment, fixed/variable behaviour, reason, owner and status. Link the review directly to the source entry.
- Distinguish New Expense from New Account Head. **Vick's approval is required before adding a head or changing a locked code.** New recurring costs also require an explicit decision about budget amount, start/end dates, frequency and whether an existing allowance already covers them.
- Statuses: Needs Review → Awaiting Evidence / Awaiting Approval → Approved / Rejected → Applied. Record reviewer, reason, effective date and mapping version. Rejected items retain evidence; duplicate items link to the accepted original.
- Notify the responsible reviewer when a new review item is created, without repeating unchanged notifications. Weekly unresolved summaries may group entries but must list each item. Do not promise recurring notifications until scheduling and delivery exist.
- Pending items must remain visible with their amounts. Include the exposure in a clearly provisional forecast where defensible; otherwise mark the result incomplete. Block finalisation for unresolved material/source completeness problems rather than treating them as zero. Never auto-create a head or silently exclude the item.
- Approval enables a versioned matching rule for appropriate future items; replay/reclassify the original source line once, retaining revision history. Changes affecting a closed month require a recorded reopening/revision.
- Keep the separate mandatory weekly Running Cost rule: every actual head increasing OR decreasing triggers end-of-week review, without a minimum threshold. New-entry alerts do not replace it.

The Chart of Accounts shell includes Approved Heads / New Entry Review layouts. Matching, approvals, imported actuals, notifications and scheduling are not implemented. Only the owner-approved source changes listed above were made; the remaining review points were not silently resolved.

## Accounting references

- [Xero: Inventory accounting](https://www.xero.com/au/guides/what-is-inventory-accounting/) — inventory purchase versus cost of goods sold.
- [ATO: PAYG withholding](https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/business-activity-statements-bas/pay-as-you-go-payg-withholding) — withheld amounts and settlement reporting.
- [Xero: Notes payable](https://www.xero.com/us/guides/notes-payable/) — distinction between financing principal and interest; general accounting reference, not Australian tax classification.
