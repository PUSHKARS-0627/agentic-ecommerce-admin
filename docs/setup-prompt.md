# Reusable D2C Catalog Setup & Onboarding Prompt

Use the prompt template below with an AI coding assistant when onboarding a new D2C brand catalog into this Agentic E-Commerce Admin & Inventory System.

---

## Prompt Template

```text
You are onboarding a D2C brand catalog into the Agentic E-Commerce Admin & Inventory Management System.

INPUTS:
- Brand Website URL: [INSERT D2C BRAND URL, e.g. https://example-brand.com]
- Product Data File: [INSERT PATH TO CSV OR XLSX, e.g. ./brand-catalog.xlsx]
- MongoDB Connection URI: [INSERT MONGODB_URI]
- Backend API Base URL: [INSERT BACKEND_URL, e.g. http://localhost:5000]

TASKS:
1. Extract & Inspect Product Data:
   - Parse the provided CSV/XLSX file (and optionally inspect publicly accessible product pages from the Brand Website URL if needed, preserving exact sourceUrl values and setting sourceType: "sourced").
   - Never fabricate official SKUs, prices, or images if missing; mark demonstration placeholders clearly as sourceType: "demonstration".

2. Map Data to the Application Schema (backend/models/Product.js):
   Map each record to:
   - name (String, required)
   - sku (String, unique, uppercase)
   - category (String: e.g., Running, Basketball, Training, Lifestyle, Apparel & Gear, or brand categories)
   - description (String)
   - price (Number >= 0)
   - imageUrl (String, optional)
   - sizes (Array of { size: String, stock: Number >= 0 })
   - stockQuantity (Number >= 0; auto-computed from sum of sizes if sizes are present)
   - lowStockThreshold (Number >= 0, default 10)
   - sourceType ("sourced" | "demonstration")
   - sourceUrl (String)

3. Import into MongoDB:
   - Write or update a Node/Mongoose import script in backend/scripts/ that upserts products by SKU using Product.findOneAndUpdate or Product.create(), validating non-negative stock and price.
   - Generate initial InventoryHistory entries for newly imported stock.
   - Verify record counts in MongoDB after import.

4. Verify Admin API Exposure:
   - Confirm the imported products appear via GET /api/products and GET /api/inventory using an authenticated Admin JWT.
   - Verify Excel round-trip export via GET /api/excel/inventory/export.

5. Verify Agent-Ready JSON & MCP Exposure:
   - Register an Agent in /agents with Inventory Manager permissions.
   - Test GET /api/agent/products, GET /api/agent/inventory, and GET /api/agent/inventory/low-stock with X-API-Key.
   - Test the MCP server tools (get_products, get_inventory, get_low_stock_products) against the newly imported catalog.
```

---

## Expected Spreadsheet Columns for Direct Import

For stock updates on existing SKUs via `/excel` (`POST /api/excel/inventory/upload`):

| Column | Required | Example | Notes |
| --- | --- | --- | --- |
| `SKU` | Yes | `DEMO-RUN-001` | Case-insensitive, matched against `Product.sku` |
| `StockQuantity` | Yes | `48` | Non-negative integer (or signed integer when `Mode=delta`) |
| `Size` | No | `US 9` | Optional size variant; updates that variant and recalculates total |
| `Mode` | No | `set` | `set` (default) or `delta` |
| `Reason` | No | `Spring restock` | Recorded in `InventoryHistory` |
