import { asyncHandler, ApiError } from '../middleware/errorHandler.js';
import {
  importInventoryFromBuffer,
  exportInventoryWorkbook,
  exportSalesWorkbook,
} from '../services/excelService.js';

export const uploadInventory = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'Please select an .xlsx or .csv file to upload.');
  }

  const result = await importInventoryFromBuffer(req.file.buffer, {
    actorType: 'human',
    userId: req.user._id,
    name: `${req.user.name} (Excel Import)`,
  });

  res.json({
    success: true,
    data: {
      filename: req.file.originalname,
      ...result,
    },
  });
});

export const downloadInventory = asyncHandler(async (req, res) => {
  const { format = 'xlsx', lowStockOnly = 'false' } = req.query;
  const { buffer, filename, contentType } = await exportInventoryWorkbook({
    format,
    lowStockOnly: lowStockOnly === 'true',
  });

  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(Buffer.from(buffer));
});

export const downloadSales = asyncHandler(async (req, res) => {
  const { format = 'xlsx', days } = req.query;
  const { buffer, filename, contentType } = await exportSalesWorkbook({
    format,
    days,
  });

  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(Buffer.from(buffer));
});
