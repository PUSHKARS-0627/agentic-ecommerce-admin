import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as XLSX from 'xlsx';
import { DEMO_PRODUCTS } from './seedData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sampleDir = path.resolve(__dirname, '../../sample-data');
fs.mkdirSync(sampleDir, { recursive: true });

// 1. Build sample-data/inventory.xlsx (matches our Excel import schema directly)
const inventoryRows = DEMO_PRODUCTS.slice(0, 12).map((p) => {
  const currentTotal = p.sizes.reduce((sum, s) => sum + s.stock, 0);
  return {
    SKU: p.sku,
    Name: p.name,
    Category: p.category,
    StockQuantity: currentTotal + 4,
    Reason: 'Sample restock upload (+4 units)',
  };
});

const invSheet = XLSX.utils.json_to_sheet(inventoryRows);
const invWb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(invWb, invSheet, 'InventoryUpdate');
XLSX.writeFile(invWb, path.join(sampleDir, 'inventory.xlsx'));

// 2. Build sample-data/sales.csv
const now = new Date();
const salesRows = DEMO_PRODUCTS.slice(0, 15).map((p, idx) => {
  const qty = (idx % 3) + 1;
  const d = new Date(now);
  d.setDate(d.getDate() - (idx * 4 + 2));
  return {
    OrderID: `ORD-SAMPLE-${1001 + idx}`,
    SKU: p.sku,
    ProductName: p.name,
    Category: p.category,
    Size: p.sizes[0]?.size || 'One Size',
    QuantitySold: qty,
    UnitPrice: p.price,
    TotalAmount: Number((p.price * qty).toFixed(2)),
    SaleDate: d.toISOString().split('T')[0],
  };
});

const salesSheet = XLSX.utils.json_to_sheet(salesRows);
const csvOutput = XLSX.utils.sheet_to_csv(salesSheet);
fs.writeFileSync(path.join(sampleDir, 'sales.csv'), csvOutput, 'utf8');

console.log('[SampleData] Generated sample-data/inventory.xlsx and sample-data/sales.csv');
