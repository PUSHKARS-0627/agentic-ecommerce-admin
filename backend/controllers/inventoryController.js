import { asyncHandler, ApiError } from '../middleware/errorHandler.js';
import {
  getInventoryOverview,
  getLowStockProducts,
  updateStock,
  getInventoryHistory,
} from '../services/inventoryService.js';

export const getInventory = asyncHandler(async (req, res) => {
  const { search, category, status, page, limit } = req.query;
  const result = await getInventoryOverview({
    search,
    category,
    status,
    page,
    limit,
  });
  res.json({ success: true, data: result });
});

export const getLowStock = asyncHandler(async (req, res) => {
  const { includeOutOfStock = 'true', limit } = req.query;
  const items = await getLowStockProducts({
    includeOutOfStock: includeOutOfStock !== 'false',
    limit,
  });
  res.json({ success: true, data: { items, count: items.length } });
});

export const adjustStock = asyncHandler(async (req, res) => {
  const { productId, sku, size, mode = 'set', quantity, reason } = req.body || {};
  if ((!productId && !sku) || quantity === undefined) {
    throw new ApiError(400, 'productId (or sku) and quantity are required.');
  }

  const result = await updateStock({
    productId,
    sku,
    size,
    mode,
    quantity,
    reason: reason || 'Admin inventory update',
    actor: {
      actorType: 'human',
      userId: req.user._id,
      name: req.user.name,
    },
  });

  res.json({ success: true, data: result });
});

export const getHistory = asyncHandler(async (req, res) => {
  const { productId, page, limit } = req.query;
  const result = await getInventoryHistory({ productId, page, limit });
  res.json({ success: true, data: result });
});
