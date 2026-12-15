import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { InventoryHistory } from '../models/InventoryHistory.js';
import { ApiError } from '../middleware/errorHandler.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function getInventoryOverview({
  search = '',
  category = '',
  status = 'all',
  page = 1,
  limit = 50,
} = {}) {
  const filter = {};

  if (search && String(search).trim()) {
    const rx = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [{ name: rx }, { sku: rx }, { category: rx }];
  }

  if (category && category !== 'all') {
    filter.category = category;
  }

  if (status === 'out_of_stock') {
    filter.stockQuantity = 0;
  } else if (status === 'low_stock') {
    filter.$and = [
      { stockQuantity: { $gt: 0 } },
      { $expr: { $lte: ['$stockQuantity', '$lowStockThreshold'] } },
    ];
  } else if (status === 'in_stock') {
    filter.$expr = { $gt: ['$stockQuantity', '$lowStockThreshold'] };
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;

  const [items, total, summaryAgg] = await Promise.all([
    Product.find(filter).sort({ stockQuantity: 1, name: 1 }).skip(skip).limit(limitNum).lean(),
    Product.countDocuments(filter),
    Product.aggregate([
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          totalStockUnits: { $sum: '$stockQuantity' },
          totalInventoryValue: {
            $sum: { $multiply: ['$stockQuantity', '$price'] },
          },
          outOfStockCount: {
            $sum: { $cond: [{ $eq: ['$stockQuantity', 0] }, 1, 0] },
          },
          lowStockCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gt: ['$stockQuantity', 0] },
                    { $lte: ['$stockQuantity', '$lowStockThreshold'] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
  ]);

  const summary = summaryAgg[0] || {
    totalProducts: 0,
    totalStockUnits: 0,
    totalInventoryValue: 0,
    outOfStockCount: 0,
    lowStockCount: 0,
  };

  return {
    items,
    summary: {
      totalProducts: summary.totalProducts,
      totalStockUnits: summary.totalStockUnits,
      totalInventoryValue: Number((summary.totalInventoryValue || 0).toFixed(2)),
      lowStockCount: summary.lowStockCount,
      outOfStockCount: summary.outOfStockCount,
    },
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  };
}

export async function getLowStockProducts({ includeOutOfStock = true, limit = 50 } = {}) {
  const filter = includeOutOfStock
    ? { $expr: { $lte: ['$stockQuantity', '$lowStockThreshold'] } }
    : {
        $and: [
          { stockQuantity: { $gt: 0 } },
          { $expr: { $lte: ['$stockQuantity', '$lowStockThreshold'] } },
        ],
      };

  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const items = await Product.find(filter)
    .sort({ stockQuantity: 1, name: 1 })
    .limit(limitNum)
    .lean();

  return items;
}

export async function updateStock({
  productId,
  sku,
  size,
  mode = 'set',
  quantity,
  reason = 'Manual inventory adjustment',
  actor,
}) {
  if (quantity === undefined || quantity === null || !Number.isFinite(Number(quantity))) {
    throw new ApiError(400, 'Quantity must be a valid number.');
  }

  const numericQty = Math.trunc(Number(quantity));
  if (!['set', 'delta'].includes(mode)) {
    throw new ApiError(400, 'Invalid update mode. Use "set" or "delta".');
  }

  let product = null;
  if (productId) {
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      throw new ApiError(400, 'Invalid product ID.');
    }
    product = await Product.findById(productId);
  } else if (sku) {
    product = await Product.findOne({ sku: String(sku).toUpperCase().trim() });
  } else {
    throw new ApiError(400, 'Either productId or sku is required.');
  }

  if (!product) {
    throw new ApiError(404, `Product not found for ${productId || sku}.`);
  }

  const previousTotal = product.stockQuantity;
  let targetSizeLabel = 'ALL';

  if (size && Array.isArray(product.sizes) && product.sizes.length > 0) {
    const normalizedSize = String(size).trim().toLowerCase();
    const sizeEntry = product.sizes.find(
      (s) => s.size.trim().toLowerCase() === normalizedSize
    );
    if (!sizeEntry) {
      const available = product.sizes.map((s) => s.size).join(', ');
      throw new ApiError(
        400,
        `Size "${size}" not found for ${product.sku}. Available sizes: ${available}`
      );
    }

    const nextSizeStock =
      mode === 'set' ? numericQty : sizeEntry.stock + numericQty;
    if (nextSizeStock < 0) {
      throw new ApiError(
        400,
        `Stock for size ${sizeEntry.size} cannot become negative (current: ${sizeEntry.stock}).`
      );
    }

    sizeEntry.stock = nextSizeStock;
    targetSizeLabel = sizeEntry.size;
    product.stockQuantity = product.sizes.reduce((sum, s) => sum + s.stock, 0);
  } else if (Array.isArray(product.sizes) && product.sizes.length > 0 && !size) {
    // Adjust proportionally or update first/distributed size to keep size-sum invariant accurate
    const nextTotal = mode === 'set' ? numericQty : previousTotal + numericQty;
    if (nextTotal < 0) {
      throw new ApiError(
        400,
        `Total stock cannot become negative (current: ${previousTotal}).`
      );
    }

    if (nextTotal === 0) {
      product.sizes.forEach((s) => {
        s.stock = 0;
      });
    } else if (previousTotal === 0) {
      const base = Math.floor(nextTotal / product.sizes.length);
      let rem = nextTotal % product.sizes.length;
      product.sizes.forEach((s) => {
        s.stock = base + (rem > 0 ? 1 : 0);
        if (rem > 0) rem -= 1;
      });
    } else {
      const diff = nextTotal - previousTotal;
      if (diff > 0) {
        const perSize = Math.floor(diff / product.sizes.length);
        let rem = diff % product.sizes.length;
        product.sizes.forEach((s) => {
          s.stock += perSize + (rem > 0 ? 1 : 0);
          if (rem > 0) rem -= 1;
        });
      } else {
        let toRemove = Math.abs(diff);
        for (let i = 0; i < product.sizes.length && toRemove > 0; i += 1) {
          const take = Math.min(product.sizes[i].stock, toRemove);
          product.sizes[i].stock -= take;
          toRemove -= take;
        }
      }
    }
    product.stockQuantity = product.sizes.reduce((sum, s) => sum + s.stock, 0);
  } else {
    const nextTotal = mode === 'set' ? numericQty : previousTotal + numericQty;
    if (nextTotal < 0) {
      throw new ApiError(
        400,
        `Stock quantity cannot become negative (current: ${previousTotal}).`
      );
    }
    product.stockQuantity = nextTotal;
  }

  await product.save();

  const updatedTotal = product.stockQuantity;
  const changeAmount = updatedTotal - previousTotal;

  const historyEntry = await InventoryHistory.create({
    product: product._id,
    productName: product.name,
    sku: product.sku,
    size: targetSizeLabel,
    previousStock: previousTotal,
    updatedStock: updatedTotal,
    changeAmount,
    reason: String(reason || 'Inventory adjustment').trim(),
    actorType: actor?.actorType || 'human',
    updatedBy: actor?.userId || null,
    updatedByAgent: actor?.agentId || null,
    updatedByName: actor?.name || 'System',
  });

  return {
    product: product.toObject(),
    history: historyEntry.toObject(),
  };
}

export async function getInventoryHistory({ productId, page = 1, limit = 30 } = {}) {
  const filter = {};
  if (productId) {
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      throw new ApiError(400, 'Invalid product ID.');
    }
    filter.product = productId;
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    InventoryHistory.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    InventoryHistory.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  };
}
