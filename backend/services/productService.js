import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { InventoryHistory } from '../models/InventoryHistory.js';
import { ApiError } from '../middleware/errorHandler.js';

export const PRODUCT_CATEGORIES = [
  'Running',
  'Basketball',
  'Training',
  'Lifestyle',
  'Apparel & Gear',
];

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeSizes(sizes) {
  if (!Array.isArray(sizes)) return [];
  return sizes
    .filter((item) => item && String(item.size || '').trim() !== '')
    .map((item) => {
      const stock = Number(item.stock ?? 0);
      if (!Number.isFinite(stock) || stock < 0) {
        throw new ApiError(400, `Invalid stock value for size "${item.size}". Must be >= 0.`);
      }
      return {
        size: String(item.size).trim(),
        stock: Math.floor(stock),
      };
    });
}

export async function listProducts({
  search = '',
  category = '',
  lowStockOnly = false,
  outOfStockOnly = false,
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

  if (outOfStockOnly) {
    filter.stockQuantity = 0;
  } else if (lowStockOnly) {
    filter.$expr = { $lte: ['$stockQuantity', '$lowStockThreshold'] };
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;

  const [items, total, categories] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
    Product.countDocuments(filter),
    Product.distinct('category'),
  ]);

  return {
    items,
    categories: categories.length ? categories : PRODUCT_CATEGORIES,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  };
}

export async function getProductById(idOrSku) {
  let product = null;
  if (mongoose.Types.ObjectId.isValid(idOrSku)) {
    product = await Product.findById(idOrSku).lean();
  }
  if (!product) {
    product = await Product.findOne({ sku: String(idOrSku).toUpperCase().trim() }).lean();
  }
  if (!product) {
    throw new ApiError(404, `Product not found: ${idOrSku}`);
  }
  return product;
}

export async function createProduct(payload, actor = null) {
  const sizes = normalizeSizes(payload.sizes);
  const price = Number(payload.price);
  if (!Number.isFinite(price) || price < 0) {
    throw new ApiError(400, 'Price must be a non-negative number.');
  }

  const lowStockThreshold =
    payload.lowStockThreshold !== undefined ? Number(payload.lowStockThreshold) : 10;
  if (!Number.isFinite(lowStockThreshold) || lowStockThreshold < 0) {
    throw new ApiError(400, 'Low-stock threshold must be a non-negative number.');
  }

  let stockQuantity = Number(payload.stockQuantity ?? 0);
  if (sizes.length > 0) {
    stockQuantity = sizes.reduce((sum, s) => sum + s.stock, 0);
  }
  if (!Number.isFinite(stockQuantity) || stockQuantity < 0) {
    throw new ApiError(400, 'Stock quantity must be a non-negative number.');
  }

  const product = await Product.create({
    name: payload.name,
    sku: String(payload.sku || '').toUpperCase().trim(),
    category: payload.category,
    description: payload.description || '',
    price: Number(price.toFixed(2)),
    imageUrl: payload.imageUrl || '',
    sizes,
    stockQuantity: Math.floor(stockQuantity),
    lowStockThreshold: Math.floor(lowStockThreshold),
    sourceType: payload.sourceType || 'demonstration',
    sourceUrl: payload.sourceUrl || '',
  });

  if (actor) {
    await InventoryHistory.create({
      product: product._id,
      productName: product.name,
      sku: product.sku,
      size: 'ALL',
      previousStock: 0,
      updatedStock: product.stockQuantity,
      changeAmount: product.stockQuantity,
      reason: 'Initial product creation',
      actorType: actor.actorType || 'human',
      updatedBy: actor.userId || null,
      updatedByAgent: actor.agentId || null,
      updatedByName: actor.name || 'System',
    });
  }

  return product.toObject();
}

export async function updateProduct(id, payload) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid product ID.');
  }

  const product = await Product.findById(id);
  if (!product) {
    throw new ApiError(404, 'Product not found.');
  }

  if (payload.name !== undefined) product.name = payload.name;
  if (payload.sku !== undefined) product.sku = String(payload.sku).toUpperCase().trim();
  if (payload.category !== undefined) product.category = payload.category;
  if (payload.description !== undefined) product.description = payload.description;
  if (payload.imageUrl !== undefined) product.imageUrl = payload.imageUrl;
  if (payload.sourceType !== undefined) product.sourceType = payload.sourceType;
  if (payload.sourceUrl !== undefined) product.sourceUrl = payload.sourceUrl;

  if (payload.price !== undefined) {
    const price = Number(payload.price);
    if (!Number.isFinite(price) || price < 0) {
      throw new ApiError(400, 'Price must be a non-negative number.');
    }
    product.price = Number(price.toFixed(2));
  }

  if (payload.lowStockThreshold !== undefined) {
    const threshold = Number(payload.lowStockThreshold);
    if (!Number.isFinite(threshold) || threshold < 0) {
      throw new ApiError(400, 'Low-stock threshold must be a non-negative number.');
    }
    product.lowStockThreshold = Math.floor(threshold);
  }

  if (payload.sizes !== undefined) {
    product.sizes = normalizeSizes(payload.sizes);
  }

  if (payload.stockQuantity !== undefined && (!product.sizes || product.sizes.length === 0)) {
    const stock = Number(payload.stockQuantity);
    if (!Number.isFinite(stock) || stock < 0) {
      throw new ApiError(400, 'Stock quantity must be a non-negative number.');
    }
    product.stockQuantity = Math.floor(stock);
  }

  await product.save();
  return product.toObject();
}

export async function deleteProduct(id, actor = null) {
  let product = null;
  if (mongoose.Types.ObjectId.isValid(id)) {
    product = await Product.findById(id);
  } else {
    product = await Product.findOne({ sku: String(id).toUpperCase().trim() });
  }

  if (!product) {
    throw new ApiError(404, 'Product not found.');
  }

  if (actor && product.stockQuantity > 0) {
    await InventoryHistory.create({
      product: product._id,
      productName: product.name,
      sku: product.sku,
      size: 'ALL',
      previousStock: product.stockQuantity,
      updatedStock: 0,
      changeAmount: -product.stockQuantity,
      reason: 'Product deleted from catalog',
      actorType: actor.actorType || 'human',
      updatedBy: actor.userId || null,
      updatedByAgent: actor.agentId || null,
      updatedByName: actor.name || 'System',
    });
  }

  await Product.deleteOne({ _id: product._id });
  return { deletedId: product._id, sku: product.sku, name: product.name };
}
