import { Agent, AGENT_PERMISSIONS, AGENT_PROFILES } from '../models/Agent.js';
import { asyncHandler, ApiError } from '../middleware/errorHandler.js';
import { listProducts, getProductById } from '../services/productService.js';
import {
  getInventoryOverview,
  getLowStockProducts,
  updateStock,
} from '../services/inventoryService.js';
import { listSales, getSalesSummary } from '../services/salesService.js';

// --- Human Admin Endpoints for Managing Agents ---

export const listAgents = asyncHandler(async (req, res) => {
  const agents = await Agent.find()
    .select('-apiKeyHash')
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    data: {
      items: agents.map((a) => ({
        id: a._id,
        name: a.name,
        description: a.description,
        keyPrefix: a.keyPrefix,
        permissions: a.permissions,
        profile: a.profile,
        isActive: a.isActive,
        lastUsedAt: a.lastUsedAt,
        createdAt: a.createdAt,
      })),
      availablePermissions: AGENT_PERMISSIONS,
      availableProfiles: AGENT_PROFILES,
    },
  });
});

export const createAgent = asyncHandler(async (req, res) => {
  const { name, description = '', permissions, profile } = req.body || {};

  if (!name || !String(name).trim()) {
    throw new ApiError(400, 'Agent name is required.');
  }

  let resolvedPerms = Array.isArray(permissions) ? permissions : [];
  let resolvedProfile = 'Custom';

  if (profile && AGENT_PROFILES[profile]) {
    resolvedProfile = profile;
    if (resolvedPerms.length === 0) {
      resolvedPerms = AGENT_PROFILES[profile];
    }
  }

  const invalidPerms = resolvedPerms.filter((p) => !AGENT_PERMISSIONS.includes(p));
  if (invalidPerms.length > 0) {
    throw new ApiError(400, `Invalid permissions: ${invalidPerms.join(', ')}`);
  }
  if (resolvedPerms.length === 0) {
    throw new ApiError(400, 'At least one permission must be assigned to the agent.');
  }

  const { rawKey, keyPrefix, apiKeyHash } = Agent.generateApiKey();

  const agent = await Agent.create({
    name: String(name).trim(),
    description: String(description).trim(),
    apiKeyHash,
    keyPrefix,
    permissions: [...new Set(resolvedPerms)],
    profile: resolvedProfile,
    isActive: true,
    createdBy: req.user._id,
  });

  res.status(201).json({
    success: true,
    data: {
      agent: {
        id: agent._id,
        name: agent.name,
        description: agent.description,
        keyPrefix: agent.keyPrefix,
        permissions: agent.permissions,
        profile: agent.profile,
        isActive: agent.isActive,
        createdAt: agent.createdAt,
      },
      // Shown strictly once upon creation
      apiKey: rawKey,
    },
  });
});

export const updateAgent = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { isActive, permissions, description } = req.body || {};

  const agent = await Agent.findById(id).select('-apiKeyHash');
  if (!agent) {
    throw new ApiError(404, 'Agent not found.');
  }

  if (isActive !== undefined) {
    agent.isActive = Boolean(isActive);
  }
  if (description !== undefined) {
    agent.description = String(description).trim();
  }
  if (permissions !== undefined) {
    if (!Array.isArray(permissions) || permissions.length === 0) {
      throw new ApiError(400, 'Permissions must be a non-empty array.');
    }
    const invalid = permissions.filter((p) => !AGENT_PERMISSIONS.includes(p));
    if (invalid.length > 0) {
      throw new ApiError(400, `Invalid permissions: ${invalid.join(', ')}`);
    }
    agent.permissions = [...new Set(permissions)];
  }

  await agent.save();

  res.json({
    success: true,
    data: {
      agent: {
        id: agent._id,
        name: agent.name,
        description: agent.description,
        keyPrefix: agent.keyPrefix,
        permissions: agent.permissions,
        profile: agent.profile,
        isActive: agent.isActive,
        lastUsedAt: agent.lastUsedAt,
        createdAt: agent.createdAt,
      },
    },
  });
});

export const rotateAgentKey = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const agent = await Agent.findById(id);
  if (!agent) {
    throw new ApiError(404, 'Agent not found.');
  }

  const { rawKey, keyPrefix, apiKeyHash } = Agent.generateApiKey();
  agent.apiKeyHash = apiKeyHash;
  agent.keyPrefix = keyPrefix;
  await agent.save();

  res.json({
    success: true,
    data: {
      agentId: agent._id,
      name: agent.name,
      keyPrefix: agent.keyPrefix,
      apiKey: rawKey,
    },
  });
});

// --- Agent-Facing JSON Endpoints (/api/agent/...) ---

export const agentGetProducts = asyncHandler(async (req, res) => {
  const { search, category, page = 1, limit = 25 } = req.query;
  const result = await listProducts({ search, category, page, limit });
  res.json({
    success: true,
    agent: req.agent.name,
    data: result,
  });
});

export const agentGetProductById = asyncHandler(async (req, res) => {
  const product = await getProductById(req.params.id);
  res.json({
    success: true,
    agent: req.agent.name,
    data: { product },
  });
});

export const agentGetInventory = asyncHandler(async (req, res) => {
  const { search, category, status, page = 1, limit = 25 } = req.query;
  const result = await getInventoryOverview({ search, category, status, page, limit });
  res.json({
    success: true,
    agent: req.agent.name,
    data: result,
  });
});

export const agentGetLowStock = asyncHandler(async (req, res) => {
  const { limit = 50 } = req.query;
  const items = await getLowStockProducts({ includeOutOfStock: true, limit });
  res.json({
    success: true,
    agent: req.agent.name,
    data: { items, count: items.length },
  });
});

export const agentGetSales = asyncHandler(async (req, res) => {
  const { search, startDate, endDate, category, days, page = 1, limit = 25 } = req.query;
  const [salesList, summary] = await Promise.all([
    listSales({ search, startDate, endDate, category, page, limit }),
    getSalesSummary({ days: days || 90, category }),
  ]);

  res.json({
    success: true,
    agent: req.agent.name,
    data: {
      ...salesList,
      periodSummary: summary,
    },
  });
});

export const agentUpdateInventory = asyncHandler(async (req, res) => {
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
    reason: reason || `Agent API update (${req.agent.name})`,
    actor: {
      actorType: 'agent',
      agentId: req.agent._id,
      name: `Agent: ${req.agent.name}`,
    },
  });

  res.json({
    success: true,
    agent: req.agent.name,
    data: result,
  });
});
