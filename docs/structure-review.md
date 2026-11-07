# Structure-only review — 7 November 2026

The visible app now shows navigation and file layouts only. The earlier working renderers and browser records are retained, but the active renderer receives no business state and does not write storage.

Six sidebar headings: Business Overview, Work Files, Profit Margin, Targets & Projections, Inventory Control, Review & Month End. Following user review, each heading now expands a dropdown of direct board links. The current section opens automatically, one dropdown opens at a time, and an All boards link retains the section index. Targets, month-end views and Chase Payments have direct deep links. Sections also list their separate files in compact rows.

Work Files groups Client Work (Client Job Files, Upcoming Clients, Client Payments), Cost Work (Running Cost, Operating Cost), and Money Records (Income, Expense, Owner Equity, Cash & Allocation). A Client Worksheet layout shows income, five direct-cost heads and profit flow. Actual / Projected tabs remain inside the two cost files; Payment Register / Chase Payments remain inside Client Payments. Comparison strips show labels without amounts.

Inventory Control includes stock, reservations, purchasing, receiving, dispatch, quick issues, returns, stocktakes, valuation and evidence layouts. Supplier Accounts, Supplier Price Lists and Supplier Documents have separate empty file layouts.

No figures, charts, stored client names, transactions, product quantities, attachments or account balances are displayed. Data-entry, export and payment controls are absent from this review mode. No records have been deleted or localStorage cleared. Source code for the prior working prototype remains available for subsequent implementation after the structure is agreed.

Validation: 43 existing finance, inventory and working-file tests pass. Browser review confirmed the six-link sidebar, grouped Work Files, Inventory Control file list, and selectable Actual / Projected tabs with empty table headings. Publication preserves owner-private access.
