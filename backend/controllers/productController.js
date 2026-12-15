import { asyncHandler, ApiError } from '../middleware/errorHandler.js';
import {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../services/productService.js';

export const getProducts = asyncHandler(async (req, res) => {
  const { search, category, lowStockOnly, outOfStockOnly, page, limit } = req.query;
  const result = await listProducts({
    search,
    category,
    lowStockOnly: lowStockOnly === 'true',
    outOfStockOnly: outOfStockOnly === 'true',
    page,
    limit,
  });
  res.json({ success: true, data: result });
});

export const getProduct = asyncHandler(async (req, res) => {
  const product = await getProductById(req.params.id);
  res.json({ success: true, data: { product } });
});

export const addProduct = asyncHandler(async (req, res) => {
  const { name, sku, category, price } = req.body || {};
  if (!name || !sku || !category || price === undefined) {
    throw new ApiError(400, 'Name, SKU, category, and price are required.');
  }

  const product = await createProduct(req.body, {
    actorType: 'human',
    userId: req.user._id,
    name: req.user.name,
  });

  res.status(201).json({ success: true, data: { product } });
});

export const editProduct = asyncHandler(async (req, res) => {
  const product = await updateProduct(req.params.id, req.body || {});
  res.json({ success: true, data: { product } });
});

export const removeProduct = asyncHandler(async (req, res) => {
  const result = await deleteProduct(req.params.id, {
    actorType: 'human',
    userId: req.user._id,
    name: req.user.name,
  });
  res.json({ success: true, data: result });
});
