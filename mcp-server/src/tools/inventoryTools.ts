import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { callBackendApi } from '../backendClient.js';

function formatSuccess(data: unknown) {
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

function formatError(err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: `Tool execution failed: ${message}`,
      },
    ],
  };
}

export function registerInventoryTools(
  server: McpServer,
  backendUrl: string,
  agentApiKey: string
) {
  server.registerTool(
    'get_products',
    {
      title: 'Get Products',
      description:
        'List or search products in the e-commerce catalog via the authenticated backend Agent API.',
      inputSchema: {
        search: z.string().optional().describe('Search by product name, SKU, or category'),
        category: z.string().optional().describe('Filter by category name'),
        page: z.number().int().min(1).optional().describe('Page number (default 1)'),
        limit: z.number().int().min(1).max(100).optional().describe('Items per page (default 25)'),
      },
    },
    async ({ search, category, page, limit }) => {
      try {
        const result = await callBackendApi(backendUrl, agentApiKey, {
          method: 'GET',
          path: '/api/agent/products',
          query: { search, category, page, limit },
        });
        return formatSuccess(result);
      } catch (err) {
        return formatError(err);
      }
    }
  );

  server.registerTool(
    'get_inventory',
    {
      title: 'Get Inventory',
      description:
        'Retrieve current inventory stock levels, summary metrics, and size variants.',
      inputSchema: {
        search: z.string().optional().describe('Search by product name or SKU'),
        category: z.string().optional().describe('Filter by category'),
        status: z
          .enum(['all', 'in_stock', 'low_stock', 'out_of_stock'])
          .optional()
          .describe('Filter by stock status'),
        page: z.number().int().min(1).optional(),
        limit: z.number().int().min(1).max(100).optional(),
      },
    },
    async ({ search, category, status, page, limit }) => {
      try {
        const result = await callBackendApi(backendUrl, agentApiKey, {
          method: 'GET',
          path: '/api/agent/inventory',
          query: { search, category, status, page, limit },
        });
        return formatSuccess(result);
      } catch (err) {
        return formatError(err);
      }
    }
  );

  server.registerTool(
    'get_low_stock_products',
    {
      title: 'Get Low Stock Products',
      description:
        'Find products whose stock quantity is at or below their configured low-stock threshold.',
      inputSchema: {
        limit: z.number().int().min(1).max(100).optional().describe('Maximum products to return'),
      },
    },
    async ({ limit }) => {
      try {
        const result = await callBackendApi(backendUrl, agentApiKey, {
          method: 'GET',
          path: '/api/agent/inventory/low-stock',
          query: { limit },
        });
        return formatSuccess(result);
      } catch (err) {
        return formatError(err);
      }
    }
  );

  server.registerTool(
    'get_sales_summary',
    {
      title: 'Get Sales Summary',
      description:
        'Retrieve sales records, revenue totals, top products, and category breakdown.',
      inputSchema: {
        days: z
          .number()
          .int()
          .min(1)
          .max(3650)
          .optional()
          .describe('Lookback window in days for period summary (default 90)'),
        category: z.string().optional().describe('Optional category filter'),
        limit: z.number().int().min(1).max(100).optional().describe('Recent sales rows to return'),
      },
    },
    async ({ days, category, limit }) => {
      try {
        const result = await callBackendApi(backendUrl, agentApiKey, {
          method: 'GET',
          path: '/api/agent/sales',
          query: { days, category, limit },
        });
        return formatSuccess(result);
      } catch (err) {
        return formatError(err);
      }
    }
  );

  server.registerTool(
    'update_inventory',
    {
      title: 'Update Inventory',
      description:
        'Update stock quantity for a product (requires write:inventory permission on the agent API key).',
      inputSchema: {
        sku: z.string().optional().describe('Product SKU (provide sku or productId)'),
        productId: z.string().optional().describe('MongoDB Product ID'),
        size: z.string().optional().describe('Optional size variant (e.g. "US 9")'),
        mode: z
          .enum(['set', 'delta'])
          .optional()
          .describe('"set" to assign exact quantity or "delta" to add/subtract'),
        quantity: z.number().int().describe('Exact stock quantity or delta adjustment'),
        reason: z.string().optional().describe('Audit log reason for stock update'),
      },
    },
    async ({ sku, productId, size, mode, quantity, reason }) => {
      try {
        const result = await callBackendApi(backendUrl, agentApiKey, {
          method: 'POST',
          path: '/api/agent/inventory/update',
          body: {
            sku,
            productId,
            size,
            mode: mode || 'set',
            quantity,
            reason: reason || 'Updated via MCP tool',
          },
        });
        return formatSuccess(result);
      } catch (err) {
        return formatError(err);
      }
    }
  );
}
