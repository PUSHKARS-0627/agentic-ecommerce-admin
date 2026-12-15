import { env } from '../config/env.js';
import { asyncHandler, ApiError } from '../middleware/errorHandler.js';
import { interpretPromptWithGemini, ALLOWED_AI_OPERATIONS } from '../services/geminiService.js';
import {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  PRODUCT_CATEGORIES,
} from '../services/productService.js';
import {
  getInventoryOverview,
  getLowStockProducts,
  updateStock,
} from '../services/inventoryService.js';
import {
  getSalesSummary,
  queryDynamicDashboard,
} from '../services/salesService.js';
import { importInventoryFromBuffer } from '../services/excelService.js';

const OPERATION_ALLOWED_ROLES = {
  search_products: ['admin', 'inventory_manager', 'analyst'],
  check_stock: ['admin', 'inventory_manager', 'analyst'],
  find_low_stock: ['admin', 'inventory_manager', 'analyst'],
  sales_summary: ['admin', 'inventory_manager', 'analyst'],
  top_selling_products: ['admin', 'inventory_manager', 'analyst'],
  generate_dashboard: ['admin', 'inventory_manager', 'analyst'],
  export_inventory: ['admin', 'inventory_manager', 'analyst'],
  export_sales: ['admin', 'inventory_manager', 'analyst'],
  general_help: ['admin', 'inventory_manager', 'analyst'],
  update_stock: ['admin', 'inventory_manager'],
  upload_inventory: ['admin', 'inventory_manager'],
  add_product: ['admin'],
  update_product: ['admin'],
  delete_product: ['admin'],
};

function assertOperationAuthorized(operation, userRole) {
  const allowed = OPERATION_ALLOWED_ROLES[operation];
  if (!allowed) {
    throw new ApiError(400, `Unsupported operation: ${operation}`);
  }
  if (!allowed.includes(userRole)) {
    throw new ApiError(
      403,
      `Permission denied: role "${userRole}" cannot execute "${operation}". Required role: ${allowed.join(' or ')}.`
    );
  }
}

async function resolveTargetProduct(params) {
  if (params.productId) {
    return getProductById(params.productId);
  }
  if (params.sku) {
    return getProductById(params.sku);
  }
  if (params.query) {
    const res = await listProducts({ search: params.query, limit: 3 });
    if (res.items.length === 0) {
      throw new ApiError(404, `No product found matching "${params.query}".`);
    }
    return res.items[0];
  }
  throw new ApiError(400, 'Please specify a product name, SKU, or ID.');
}

async function executeOperation({ operation, params, user, file, confirmed }) {
  assertOperationAuthorized(operation, user.role);

  const actor = {
    actorType: 'human',
    userId: user._id,
    name: `${user.name} (AI Assistant)`,
  };

  switch (operation) {
    case 'search_products': {
      const result = await listProducts({
        search: params.query || params.sku || '',
        category: params.category || '',
        limit: params.limit || 12,
      });
      return {
        status: 'executed',
        operation,
        message: `Found ${result.pagination.total} matching product(s).`,
        resultType: 'products',
        data: result.items,
      };
    }

    case 'add_product': {
      if (!params.name || !params.sku || params.price === undefined) {
        throw new ApiError(
          400,
          'To add a product, please provide product name, SKU, and price (category optional, defaults to Lifestyle).'
        );
      }
      const category = PRODUCT_CATEGORIES.includes(params.category)
        ? params.category
        : params.category || 'Lifestyle';
      const product = await createProduct(
        {
          name: params.name,
          sku: params.sku,
          category,
          price: params.price,
          stockQuantity: params.stockQuantity ?? 0,
          lowStockThreshold: params.lowStockThreshold ?? 10,
          description: params.description || 'Added via AI Assistant',
        },
        actor
      );
      return {
        status: 'executed',
        operation,
        message: `Created product "${product.name}" (SKU: ${product.sku}) at $${product.price.toFixed(2)} with ${product.stockQuantity} units.`,
        resultType: 'product',
        data: product,
      };
    }

    case 'update_product': {
      const target = await resolveTargetProduct(params);
      const updates = {};
      if (params.name !== undefined) updates.name = params.name;
      if (params.category !== undefined) updates.category = params.category;
      if (params.price !== undefined) updates.price = params.price;
      if (params.description !== undefined) updates.description = params.description;
      if (params.lowStockThreshold !== undefined) {
        updates.lowStockThreshold = params.lowStockThreshold;
      }

      if (Object.keys(updates).length === 0) {
        throw new ApiError(
          400,
          `Identified "${target.name}" (${target.sku}), but no updated fields (e.g. price, name, category) were specified.`
        );
      }

      const updated = await updateProduct(target._id.toString(), updates);
      return {
        status: 'executed',
        operation,
        message: `Updated "${updated.name}" (${updated.sku}).`,
        resultType: 'product',
        data: updated,
      };
    }

    case 'delete_product': {
      const target = await resolveTargetProduct(params);
      if (!confirmed) {
        return {
          status: 'confirmation_required',
          operation,
          message: `Confirm permanent deletion of "${target.name}" (SKU: ${target.sku}, Current Stock: ${target.stockQuantity}).`,
          pendingAction: {
            operation,
            params: { ...params, productId: target._id.toString(), sku: target.sku },
            targetSummary: {
              id: target._id,
              name: target.name,
              sku: target.sku,
              stockQuantity: target.stockQuantity,
              price: target.price,
            },
          },
        };
      }

      const deleted = await deleteProduct(target._id.toString(), actor);
      return {
        status: 'executed',
        operation,
        message: `Deleted product "${deleted.name}" (${deleted.sku}) from the catalog.`,
        resultType: 'deleted',
        data: deleted,
      };
    }

    case 'check_stock': {
      if (params.sku || params.query || params.productId) {
        const result = await getInventoryOverview({
          search: params.sku || params.query || '',
          limit: 10,
        });
        return {
          status: 'executed',
          operation,
          message: `Retrieved inventory status for ${result.items.length} matching product(s).`,
          resultType: 'inventory',
          data: result,
        };
      }
      const overview = await getInventoryOverview({ limit: 15 });
      return {
        status: 'executed',
        operation,
        message: `Current inventory holds ${overview.summary.totalStockUnits} total units across ${overview.summary.totalProducts} products.`,
        resultType: 'inventory',
        data: overview,
      };
    }

    case 'update_stock': {
      const target = await resolveTargetProduct(params);
      const qty = params.quantity ?? params.stockQuantity;
      if (qty === undefined) {
        throw new ApiError(400, 'Please specify the stock quantity to set or adjust.');
      }

      const mode = params.mode || 'set';
      const isConsequential =
        (mode === 'delta' && qty < 0) ||
        (mode === 'set' && qty < target.stockQuantity) ||
        Math.abs(qty) >= 50;

      if (isConsequential && !confirmed) {
        const projected =
          mode === 'set' ? qty : target.stockQuantity + qty;
        return {
          status: 'confirmation_required',
          operation,
          message: `Confirm stock update for "${target.name}" (${target.sku}): ${target.stockQuantity} → ${projected} units.`,
          pendingAction: {
            operation,
            params: {
              ...params,
              quantity: qty,
              productId: target._id.toString(),
              sku: target.sku,
              mode,
            },
            targetSummary: {
              id: target._id,
              name: target.name,
              sku: target.sku,
              currentStock: target.stockQuantity,
              projectedStock: projected,
            },
          },
        };
      }

      const updated = await updateStock({
        productId: target._id.toString(),
        size: params.size,
        mode,
        quantity: qty,
        reason: params.reason || 'AI Assistant stock adjustment',
        actor,
      });

      return {
        status: 'executed',
        operation,
        message: `Updated "${updated.product.name}" (${updated.product.sku}) stock: ${updated.history.previousStock} → ${updated.history.updatedStock} units.`,
        resultType: 'stock_update',
        data: updated,
      };
    }

    case 'find_low_stock': {
      const items = await getLowStockProducts({
        includeOutOfStock: true,
        limit: params.limit || 25,
      });
      return {
        status: 'executed',
        operation,
        message:
          items.length > 0
            ? `Found ${items.length} product(s) at or below their low-stock threshold.`
            : 'All products are currently above their low-stock thresholds.',
        resultType: 'low_stock',
        data: items,
      };
    }

    case 'sales_summary': {
      const summary = await getSalesSummary({
        days: params.days || 90,
        category: params.category || '',
      });
      return {
        status: 'executed',
        operation,
        message: `Sales summary (last ${summary.periodDays} days): ${summary.totalOrders} orders, ${summary.totalUnitsSold} units sold, $${summary.totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} revenue.`,
        resultType: 'sales_summary',
        data: summary,
      };
    }

    case 'top_selling_products': {
      const dashboard = await queryDynamicDashboard({
        metric: 'top_selling_products',
        chartType: 'bar',
        dateRangeDays: params.days || 180,
        limit: params.limit || 5,
        category: params.category || '',
        title: `Top ${params.limit || 5} Selling Products`,
      });
      return {
        status: 'executed',
        operation,
        message: `Top ${dashboard.data.length} selling products retrieved from MongoDB.`,
        resultType: 'dashboard',
        data: dashboard,
      };
    }

    case 'generate_dashboard': {
      const dashboard = await queryDynamicDashboard({
        metric: params.metric || 'monthly_revenue',
        chartType: params.chartType || 'bar',
        dateRangeDays: params.days || 180,
        limit: params.limit || 5,
        category: params.category || '',
        productQuery: params.query || '',
        title: params.title || '',
      });
      return {
        status: 'executed',
        operation,
        message: `Generated dashboard: ${dashboard.title}.`,
        resultType: 'dashboard',
        data: dashboard,
      };
    }

    case 'export_inventory': {
      const format = params.format === 'csv' ? 'csv' : 'xlsx';
      const lowStockOnly = Boolean(params.lowStockOnly);
      const endpoint = `/excel/inventory/export?format=${format}&lowStockOnly=${lowStockOnly}`;
      return {
        status: 'executed',
        operation,
        message: `Prepared ${lowStockOnly ? 'low-stock ' : ''}inventory export (${format.toUpperCase()}). Downloading from backend service.`,
        resultType: 'download',
        data: {
          endpoint,
          filename: `${lowStockOnly ? 'low-stock-inventory' : 'inventory-export'}.${format}`,
          format,
        },
      };
    }

    case 'export_sales': {
      const format = params.format === 'csv' ? 'csv' : 'xlsx';
      const daysParam = params.days ? `&days=${params.days}` : '';
      const endpoint = `/excel/sales/export?format=${format}${daysParam}`;
      return {
        status: 'executed',
        operation,
        message: `Prepared sales report export (${format.toUpperCase()}). Downloading from backend service.`,
        resultType: 'download',
        data: {
          endpoint,
          filename: `sales-export.${format}`,
          format,
        },
      };
    }

    case 'upload_inventory': {
      if (!file) {
        return {
          status: 'file_required',
          operation,
          message:
            'No spreadsheet file is currently attached. Please attach an .xlsx or .csv file using the file picker in the prompt bar, then send your upload request again.',
          resultType: 'text',
        };
      }

      const importResult = await importInventoryFromBuffer(file.buffer, {
        actorType: 'human',
        userId: user._id,
        name: `${user.name} (AI Assistant Upload)`,
      });

      return {
        status: 'executed',
        operation,
        message: `Processed "${file.originalname}": ${importResult.successCount} row(s) updated, ${importResult.failureCount} failed.`,
        resultType: 'import_result',
        data: {
          filename: file.originalname,
          ...importResult,
        },
      };
    }

    case 'general_help':
    default: {
      return {
        status: 'executed',
        operation: 'general_help',
        message:
          'I can search/add/update/delete products, inspect or adjust inventory stock, summarize sales, render dynamic analytics dashboards, and run real Excel/CSV imports and exports.',
        resultType: 'text',
      };
    }
  }
}

export const getAssistantStatus = asyncHandler(async (req, res) => {
  const configured =
    Boolean(env.geminiApiKey) &&
    env.geminiApiKey !== 'your_google_gemini_api_key_here';

  res.json({
    success: true,
    data: {
      configured,
      model: env.geminiModel,
      supportedOperations: ALLOWED_AI_OPERATIONS,
    },
  });
});

export const handlePrompt = asyncHandler(async (req, res) => {
  const prompt = req.body?.prompt;
  if (!prompt || !String(prompt).trim()) {
    throw new ApiError(400, 'Prompt text is required.');
  }

  const plan = await interpretPromptWithGemini(String(prompt).trim(), Boolean(req.file));
  const execution = await executeOperation({
    operation: plan.operation,
    params: plan.params,
    user: req.user,
    file: req.file,
    confirmed: false,
  });

  res.json({
    success: true,
    data: {
      interpreted: {
        operation: plan.operation,
        summary: plan.summary,
        params: plan.params,
      },
      ...execution,
    },
  });
});

export const confirmOperation = asyncHandler(async (req, res) => {
  const { operation, params } = req.body || {};
  if (!operation || !ALLOWED_AI_OPERATIONS.includes(operation)) {
    throw new ApiError(400, 'Invalid or missing operation to confirm.');
  }

  const execution = await executeOperation({
    operation,
    params: params || {},
    user: req.user,
    file: null,
    confirmed: true,
  });

  res.json({
    success: true,
    data: execution,
  });
});
