# Inventory Management — 18 November 2026

Inventory Control now opens working warehouse boards instead of empty layout previews. Other sections remain structure-only. The existing FIFO engine, purchasing approval, receiving, dispatch, quick issues, stocktake and evidence workflows are reused.

## Startup and data protection

Active warehouse data is stored in `accounting-crm-inventory-v1`, separate from the financial demo root. A fresh workspace starts without sample suppliers, products or stock. Existing dedicated inventory is preserved; earlier legacy warehouse records with manually entered activity are recovered without modifying the archived financial root. Catalogue and supplier documents remain browser-local. No shared database, authenticated approvals, live CRM or accounting integration is supplied.

## Catalogue source

The user identified Cost Cut File in Google Drive. Read-only inspection of its Inventory - New tab found 277 populated rows across 14 categories. The headers are Category, Size Explain, Brand of Products, Series, Model Name, Supplier, Price, Cents per Watt and Update Date.

48 rows lack model, supplier and price; one additional row lacks supplier. Some small-material descriptions appear in the brand column. Labels such as OSW + Achievers need supplier-choice review, not automatic creation of a combined supplier. Stock units, stable SKUs, tax basis and warehouse balances are not verified by this sheet.

A local review JSON is delivered separately; its commercial rows and prices are not included in hosted assets or GitHub. The app can load that file into Catalogue Review, search rows, then create each reviewed product. Loading the queue creates no products, batches, opening stock or movements. Re-import merges by source reference; a reviewed source row cannot silently create another product. Product creation also rejects duplicate brand/model/unit and duplicate SKU/barcode.

During review, choose the exact stock unit, correct the brand/description/model, select the preferred supplier and enter a verified ex-GST cost. The source price is displayed only as an unverified reference. Incomplete rows remain available for review; they are not filled with guessed identifiers or prices. Source row references are snapshot provenance, not immutable external SKU identities.

Opening quantities require an evidenced stocktake and approval or an actual supplier receipt. Supplier Accounts currently provides the supplier directory and purchasing commitments; reconciled bills/payments/credits remain in the accounting system. Supplier price lists/documents are stored separately and do not update product valuation automatically.

## Verification

47 domain tests passed, including the existing finance/inventory/workfile suite and four new tests for empty startup, preservation/recovery, catalogue staging with no stock, idempotent review imports and source-row duplicate protection. Browser QA confirmed empty initial stock, supplier and product entry, evidenced opening count of 10, named approval and persistence after reload. QA records exist only on localhost, not in deployed source or the hosted origin.
