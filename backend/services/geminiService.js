import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env.js';
import { ApiError } from '../middleware/errorHandler.js';

export const ALLOWED_AI_OPERATIONS = [
  'search_products',
  'add_product',
  'update_product',
  'delete_product',
  'check_stock',
  'update_stock',
  'find_low_stock',
  'sales_summary',
  'top_selling_products',
  'generate_dashboard',
  'export_inventory',
  'export_sales',
  'upload_inventory',
  'general_help',
];

const aiPlanSchema = z.object({
  operation: z.enum(ALLOWED_AI_OPERATIONS),
  summary: z.string().min(1),
  requiresConfirmation: z.boolean().default(false),
  params: z
    .object({
      query: z.string().optional(),
      sku: z.string().optional(),
      productId: z.string().optional(),
      name: z.string().optional(),
      category: z.string().optional(),
      description: z.string().optional(),
      price: z.number().nonnegative().optional(),
      stockQuantity: z.number().int().nonnegative().optional(),
      lowStockThreshold: z.number().int().nonnegative().optional(),
      size: z.string().optional(),
      mode: z.enum(['set', 'delta']).optional(),
      quantity: z.number().int().optional(),
      reason: z.string().optional(),
      days: z.number().int().positive().optional(),
      limit: z.number().int().positive().max(50).optional(),
      format: z.enum(['xlsx', 'csv']).optional(),
      lowStockOnly: z.boolean().optional(),
      metric: z
        .enum([
          'monthly_revenue',
          'sales_by_category',
          'top_selling_products',
          'low_stock_products',
          'inventory_by_category',
          'month_over_month_sales',
          'product_stock_movement',
        ])
        .optional(),
      chartType: z.enum(['bar', 'line', 'table']).optional(),
      title: z.string().optional(),
    })
    .default({}),
});

const SYSTEM_INSTRUCTION = `You are the structured command router for an E-Commerce Admin & Inventory Management System.
Your job is ONLY to interpret the user's natural-language request and emit a single JSON object selecting one predefined operation and structured parameters.
Never output SQL, MongoDB queries, JavaScript, or shell commands.

Catalog categories: Running, Basketball, Training, Lifestyle, Apparel & Gear.

Supported operations:
1. "search_products": find products by name/SKU/category. Params: query, category, limit.
2. "add_product": create a new product. Params: name, sku, category, price, stockQuantity, lowStockThreshold, description.
3. "update_product": update product fields (price, name, category, description, lowStockThreshold). Params: sku or productId or query, plus fields to update.
4. "delete_product": delete a product. Set requiresConfirmation=true. Params: sku or productId or query.
5. "check_stock": check stock for a product or overall inventory. Params: query or sku.
6. "update_stock": adjust stock for a product (set or delta). Params: sku or query, size (optional), mode ("set" or "delta"), quantity (integer), reason. Set requiresConfirmation=true when reducing stock or making large changes (>= 50 units).
7. "find_low_stock": list low-stock or out-of-stock products. Params: limit.
8. "sales_summary": summarize sales and revenue. Params: days (default 90), category.
9. "top_selling_products": list top-selling products. Params: days, limit.
10. "generate_dashboard": render an analytics chart/table/dashboard. Params: metric (one of monthly_revenue, sales_by_category, top_selling_products, low_stock_products, inventory_by_category, month_over_month_sales, product_stock_movement), chartType (bar, line, table), days, limit, category, query (for product_stock_movement), title.
11. "export_inventory": export inventory spreadsheet. Params: format ("xlsx" or "csv"), lowStockOnly (boolean).
12. "export_sales": export sales spreadsheet. Params: format ("xlsx" or "csv"), days (optional).
13. "upload_inventory": process an attached spreadsheet file to update inventory.
14. "general_help": when request is greeting, unclear, or unsupported.

Always respond with valid JSON matching the schema.`;

export async function interpretPromptWithGemini(prompt, hasAttachedFile = false) {
  if (!env.geminiApiKey || env.geminiApiKey === 'your_google_gemini_api_key_here') {
    throw new ApiError(
      503,
      'Gemini API is not configured. Add a valid GEMINI_API_KEY in backend/.env to enable AI Assistant natural-language interpretation.'
    );
  }

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });

  const enrichedPrompt = hasAttachedFile
    ? `[Context: The user has attached a spreadsheet file in the UI.]\nUser request: ${prompt}`
    : `User request: ${prompt}`;

  let response;
  try {
    response = await ai.models.generateContent({
      model: env.geminiModel,
      contents: enrichedPrompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            operation: {
              type: Type.STRING,
              enum: ALLOWED_AI_OPERATIONS,
            },
            summary: { type: Type.STRING },
            requiresConfirmation: { type: Type.BOOLEAN },
            params: {
              type: Type.OBJECT,
              properties: {
                query: { type: Type.STRING },
                sku: { type: Type.STRING },
                productId: { type: Type.STRING },
                name: { type: Type.STRING },
                category: { type: Type.STRING },
                description: { type: Type.STRING },
                price: { type: Type.NUMBER },
                stockQuantity: { type: Type.INTEGER },
                lowStockThreshold: { type: Type.INTEGER },
                size: { type: Type.STRING },
                mode: { type: Type.STRING, enum: ['set', 'delta'] },
                quantity: { type: Type.INTEGER },
                reason: { type: Type.STRING },
                days: { type: Type.INTEGER },
                limit: { type: Type.INTEGER },
                format: { type: Type.STRING, enum: ['xlsx', 'csv'] },
                lowStockOnly: { type: Type.BOOLEAN },
                metric: {
                  type: Type.STRING,
                  enum: [
                    'monthly_revenue',
                    'sales_by_category',
                    'top_selling_products',
                    'low_stock_products',
                    'inventory_by_category',
                    'month_over_month_sales',
                    'product_stock_movement',
                  ],
                },
                chartType: { type: Type.STRING, enum: ['bar', 'line', 'table'] },
                title: { type: Type.STRING },
              },
            },
          },
          required: ['operation', 'summary', 'requiresConfirmation', 'params'],
        },
      },
    });
  } catch (err) {
    throw new ApiError(
      502,
      `Gemini API request failed: ${err.message || 'Unknown upstream error'}`
    );
  }

  const rawText = response.text;
  if (!rawText) {
    throw new ApiError(502, 'Gemini returned an empty response.');
  }

  let parsedJson;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new ApiError(502, 'Gemini returned invalid JSON output.');
  }

  const validated = aiPlanSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new ApiError(400, 'AI response failed operation validation.', validated.error.flatten());
  }

  return validated.data;
}
