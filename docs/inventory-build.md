# Inventory build — 3 November 2026

Requirements are recorded in AGENTS.md. Inventory is a product-generic operational module, not an accounting ledger. The new workspace retains existing finance data and migrates legacy inventory quantities and reservations. The additional Talesun product is explicitly illustrative sample data, not actual business stock.

## Implemented in the browser demo

- Compact Stock & Demand table: exact SKU/group/brand/model/unit, on-hand, blocked, outstanding sold, allocated, rep holds, available, incoming, shortages and minimums. Brand/group filters, grouped totals separated by unit and per-product FIFO allocation detail.
- Product profiles, barcode fields, units, preferred suppliers, minimum/target/pack/lead-time policies, obsolete flag and serial-tracking option. New products start at zero; use an opening stocktake or receipt.
- Multi-line confirmed orders across product groups, automatic oldest-batch allocation, partial availability/backorders, cancellation and shortage-to-PO draft.
- Expiring rep holds, low-stock/obsolete approval reference, release and conversion into a sale without a second reservation.
- PO, supplier quote entry, side-by-side quantity/price review, recorded approval, supplier sales order and packing slip, optional supplier collection/in-transit state and partial warehouse receipts. These statuses record the user's manual communications; no supplier email is sent.
- Quantity/photo/reference receiving, optional serial lists, serial duplication checks, separate damaged-hold batches, actual on-hand update and outstanding incoming quantities.
- Preparation, frozen packing/dispatch-slip quantities, pallet and pickup-tray print layouts, partial collection/dispatch, collector/releaser evidence, and separate delivered confirmation.
- Quick issues with generated references, taker/releaser/job, pending job allocation without a second deduction, unknown-item photo queue and later SKU identification.
- Linked customer/job returns into inspection hold; supplier returns; damage, approved write-offs, inspection release and free-stock location transfers.
- Opening/monthly SKU counts, evidence, approval, movement-based adjustment, protection of allocated quantities and rejection if stock moved after the count.
- Buying planner: 30/60/90-day issued quantities, firm demand, rep holds, incoming, shortages, pack-rounded suggestions with/without unsold holds, supplier specials and quote/receipt references.
- Movement and approval history, stored image/PDF evidence, stock-position CSV and provisional purchase-cost references. Financial overview remains driven by separate sample accounting figures.

## State and evidence safety

Commands clone the ledger, validate all lines and commit only after success. Failed receipts/dispatches cannot partially change quantities. Unique order, purchase, receipt and quick-issue references prevent repeated processing. Receipt serials are checked against historical receipts. Existing allocations are protected against quick issues and counts. Ready-for-dispatch allocation/slip snapshots are retained; later receipts cannot silently change the prepared quantities.

The root inventory projection, red line tags and exports derive from this same warehouse ledger. An inventory revision check detects a stale browser tab before saving. Browser storage errors block the operation instead of displaying a successful save. Evidence is stored with the local record; up to three PNG/JPEG/WebP/PDF files, 750 KB each, subject to browser quota. Evidence references are supported when attachments are too large.

## Material limits before real warehouse use

- Data and attachments remain in localStorage for this browser/origin. They are not shared across staff or devices, backed up centrally or transactionally protected across concurrent users. Do not treat this as production warehouse storage.
- Actors and approvals are entered names, not authenticated roles. Logs are not tamper-resistant. Physical warehouse handover still needs an enforced staff process.
- Sales CRM/accounting sync, supplier messaging, goods ownership/in-transit accounting, landed costs, GST handling, valuation policy and COGS posting are not connected. Purchase unit costs are provisional references, not final accounting inventory values.
- Stock units are explicit; carton/pack conversion rules are not configured. Barcode scanning uses keyboard/scanner input; camera scanning is not implemented. Serial capture/duplicate checks exist, but advanced serial-specific picking and serial stocktake reconciliation need further work.
- Supplier returns keep their credit/replacement reference; financial credit settlement is handled in accounting. Substitutions/revised PO versions and a separate permission-backed purchasing approval workflow remain future work.
- The planner suggests quantities but does not create/send purchases automatically or guarantee incoming goods meet job due dates.

## Verification

27 Node tests passed covering the prior finance behavior and inventory FIFO, shortages, hold conversion/expiry, partial receipts, serial duplication, dispatch idempotency, quick-issue allocation, damage/write-offs, stocktake protection, reorder suggestions, linked returns, partial dispatch snapshots, supplier in-transit stock and product identity/unit validation.

Browser checks: a new 30-unit sale changed the Talesun example from 300 on-hand/100 allocated/200 available to 300/130/170; recorded a 50-unit PO, a quote price change from 90.00 to 90.25, approval and supplier order/packing slip; received 20 with two damaged, leaving the PO part-received; saved a sample photo and confirmed it survived reload; generated three warehouse slip copies and collected the 30-unit order with collector/releaser evidence. No browser console errors observed during those checks.

The user reinforced compact rows during implementation. Inventory now uses a single-row navigation strip, compact metrics, one row per stock/order/event and inline actions. Longer order requirements open in a detail view; adjustments are rows rather than large operation cards. The tested stock row was 46 pixels high. A 390-pixel mobile check showed no document-level horizontal overflow; tables and navigation scroll within their own containers. Default viewport was restored.
