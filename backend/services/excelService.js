import * as XLSX from 'xlsx';
import { Product } from '../models/Product.js';
import { Sale } from '../models/Sale.js';
import { updateStock } from './inventoryService.js';
import { ApiError } from '../middleware/errorHandler.js';

function getCellValue(row, candidateKeys) {
  const normalizedMap = new Map();
  for (const [k, v] of Object.entries(row)) {
    normalizedMap.set(String(k).trim().toLowerCase().replace(/[\s_-]+/g, ''), v);
  }
  for (const key of candidateKeys) {
    const val = normalizedMap.get(key.toLowerCase().replace(/[\s_-]+/g, ''));
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return val;
    }
  }
  return undefined;
}

export async function importInventoryFromBuffer(buffer, actor) {
  if (!buffer || buffer.length === 0) {
    throw new ApiError(400, 'Uploaded file is empty.');
  }

  let workbook;
  try {
    workbook = XLSX.read(buffer, { type: 'buffer' });
  } catch {
    throw new ApiError(400, 'Unable to parse spreadsheet file. Please upload a valid .xlsx or .csv file.');
  }

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new ApiError(400, 'Spreadsheet contains no sheets.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new ApiError(400, 'Spreadsheet contains no data rows.');
  }

  const errors = [];
  const updatedProducts = [];

  for (let idx = 0; idx < rows.length; idx += 1) {
    const rowNum = idx + 2; // 1-based header + 1
    const row = rows[idx];

    const rawSku = getCellValue(row, ['sku', 'productsku', 'itemcode']);
    const rawStock = getCellValue(row, ['stockquantity', 'stock', 'quantity', 'qty', 'newstock']);
    const rawMode = getCellValue(row, ['mode', 'updatemode']);
    const rawSize = getCellValue(row, ['size', 'variant']);
    const rawReason = getCellValue(row, ['reason', 'note', 'notes']);

    if (!rawSku) {
      errors.push({
        row: rowNum,
        sku: '',
        message: 'Missing required SKU column value.',
      });
      continue;
    }

    const sku = String(rawSku).toUpperCase().trim();
    if (rawStock === undefined) {
      errors.push({
        row: rowNum,
        sku,
        message: 'Missing required stock quantity column value.',
      });
      continue;
    }

    const parsedStock = Number(rawStock);
    if (!Number.isFinite(parsedStock) || !Number.isInteger(parsedStock)) {
      errors.push({
        row: rowNum,
        sku,
        message: `Invalid stock quantity "${rawStock}". Must be an integer.`,
      });
      continue;
    }

    const mode = String(rawMode || 'set').trim().toLowerCase() === 'delta' ? 'delta' : 'set';
    if (mode === 'set' && parsedStock < 0) {
      errors.push({
        row: rowNum,
        sku,
        message: `Stock quantity cannot be negative (${parsedStock}).`,
      });
      continue;
    }

    try {
      const result = await updateStock({
        sku,
        size: rawSize ? String(rawSize).trim() : undefined,
        mode,
        quantity: parsedStock,
        reason: rawReason ? String(rawReason).trim() : 'Spreadsheet bulk import',
        actor,
      });

      updatedProducts.push({
        row: rowNum,
        sku: result.product.sku,
        name: result.product.name,
        previousStock: result.history.previousStock,
        updatedStock: result.history.updatedStock,
        changeAmount: result.history.changeAmount,
      });
    } catch (err) {
      errors.push({
        row: rowNum,
        sku,
        message: err.message || 'Failed to update product stock.',
      });
    }
  }

  return {
    totalRows: rows.length,
    successCount: updatedProducts.length,
    failureCount: errors.length,
    updatedProducts,
    errors,
  };
}

export async function exportInventoryWorkbook({ format = 'xlsx', lowStockOnly = false } = {}) {
  const filter = lowStockOnly
    ? { $expr: { $lte: ['$stockQuantity', '$lowStockThreshold'] } }
    : {};

  const products = await Product.find(filter).sort({ sku: 1 }).lean();

  const dataRows = products.map((p) => {
    const status =
      p.stockQuantity === 0
        ? 'Out of Stock'
        : p.stockQuantity <= p.lowStockThreshold
          ? 'Low Stock'
          : 'In Stock';

    const sizesSummary = Array.isArray(p.sizes) && p.sizes.length
      ? p.sizes.map((s) => `${s.size}:${s.stock}`).join('; ')
      : '';

    return {
      SKU: p.sku,
      Name: p.name,
      Category: p.category,
      Price: p.price,
      StockQuantity: p.stockQuantity,
      LowStockThreshold: p.lowStockThreshold,
      Status: status,
      Sizes: sizesSummary,
      SourceType: p.sourceType || 'demonstration',
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(dataRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Inventory');

  const safeFormat = String(format).toLowerCase() === 'csv' ? 'csv' : 'xlsx';
  const buffer = XLSX.write(workbook, {
    type: 'buffer',
    bookType: safeFormat,
  });

  const prefix = lowStockOnly ? 'low-stock-inventory' : 'inventory-export';
  return {
    buffer,
    filename: `${prefix}.${safeFormat}`,
    contentType:
      safeFormat === 'csv'
        ? 'text/csv; charset=utf-8'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  };
}

export async function exportSalesWorkbook({ format = 'xlsx', days } = {}) {
  const filter = {};
  if (days && Number.isFinite(Number(days))) {
    const since = new Date();
    since.setDate(since.getDate() - Math.max(1, Number(days)));
    filter.saleDate = { $gte: since };
  }

  const sales = await Sale.find(filter).sort({ saleDate: -1 }).lean();

  const dataRows = sales.map((s) => ({
    OrderID: s.orderId,
    SKU: s.sku,
    ProductName: s.productName,
    Category: s.category,
    Size: s.size || '-',
    QuantitySold: s.quantitySold,
    UnitPrice: s.unitPrice,
    TotalAmount: s.totalAmount,
    SaleDate: new Date(s.saleDate).toISOString().split('T')[0],
  }));

  const worksheet = XLSX.utils.json_to_sheet(dataRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Sales');

  const safeFormat = String(format).toLowerCase() === 'csv' ? 'csv' : 'xlsx';
  const buffer = XLSX.write(workbook, {
    type: 'buffer',
    bookType: safeFormat,
  });

  return {
    buffer,
    filename: `sales-export.${safeFormat}`,
    contentType:
      safeFormat === 'csv'
        ? 'text/csv; charset=utf-8'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  };
}
