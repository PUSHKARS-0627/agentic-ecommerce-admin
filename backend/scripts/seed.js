import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { Sale } from '../models/Sale.js';
import { InventoryHistory } from '../models/InventoryHistory.js';
import { Agent, AGENT_PROFILES } from '../models/Agent.js';
import { DEMO_PRODUCTS, buildDemoSales } from './seedData.js';

/**
 * Idempotent production-safe seed script.
 * Does NOT delete or overwrite existing records unless --reset is explicitly passed in non-production.
 */
async function seed() {
  const allowReset =
    process.argv.includes('--reset') && process.env.NODE_ENV !== 'production';

  console.log('[Seed] Connecting to MongoDB...');
  await connectDB();

  if (allowReset) {
    console.log('[Seed] --reset flag detected (non-production): clearing collections...');
    await Promise.all([
      User.deleteMany({}),
      Product.deleteMany({}),
      Sale.deleteMany({}),
      InventoryHistory.deleteMany({}),
      Agent.deleteMany({}),
    ]);
  }

  // 1. Seed Demo Users idempotently
  const userSpecs = [
    {
      name: 'Alex Mercer',
      email: 'admin@athleticdemo.com',
      password: process.env.SEED_ADMIN_PASSWORD || 'Admin@123',
      role: 'admin',
    },
    {
      name: 'Jordan Chen',
      email: 'inventory@athleticdemo.com',
      password: process.env.SEED_INVENTORY_PASSWORD || 'Inventory@123',
      role: 'inventory_manager',
    },
    {
      name: 'Samira Patel',
      email: 'analyst@athleticdemo.com',
      password: process.env.SEED_ANALYST_PASSWORD || 'Analyst@123',
      role: 'analyst',
    },
  ];

  let usersCreated = 0;
  let adminUser = null;
  for (const spec of userSpecs) {
    let existing = await User.findOne({ email: spec.email });
    if (!existing) {
      const passwordHash = await User.hashPassword(spec.password);
      existing = await User.create({
        name: spec.name,
        email: spec.email,
        passwordHash,
        role: spec.role,
        isActive: true,
      });
      usersCreated += 1;
    }
    if (spec.role === 'admin' && !adminUser) {
      adminUser = existing;
    }
  }

  // 2. Seed Products idempotently by SKU
  let productsCreated = 0;
  const allDemoProducts = [];
  for (const item of DEMO_PRODUCTS) {
    let product = await Product.findOne({ sku: item.sku });
    if (!product) {
      product = await Product.create({
        ...item,
        sourceType: 'demonstration',
      });
      productsCreated += 1;
    }
    allDemoProducts.push(product);
  }

  const productsBySku = new Map(allDemoProducts.map((p) => [p.sku, p]));

  // 3. Seed Sales idempotently by orderId
  const salesDocs = buildDemoSales(productsBySku);
  let salesCreated = 0;
  for (const sale of salesDocs) {
    const exists = await Sale.exists({ orderId: sale.orderId });
    if (!exists) {
      await Sale.create(sale);
      salesCreated += 1;
    }
  }

  // 4. Seed Initial Inventory History only if empty
  let historyCreated = 0;
  const historyCount = await InventoryHistory.countDocuments();
  if (historyCount === 0 && adminUser) {
    const historyDocs = allDemoProducts.slice(0, 10).map((p, idx) => ({
      product: p._id,
      productName: p.name,
      sku: p.sku,
      size: 'ALL',
      previousStock: Math.max(0, p.stockQuantity - 5),
      updatedStock: p.stockQuantity,
      changeAmount: p.stockQuantity - Math.max(0, p.stockQuantity - 5),
      reason: idx % 2 === 0 ? 'Initial warehouse intake' : 'Quarterly stock reconciliation',
      actorType: 'human',
      updatedBy: adminUser._id,
      updatedByName: adminUser.name,
    }));
    await InventoryHistory.insertMany(historyDocs);
    historyCreated = historyDocs.length;
  }

  // 5. Seed Demo Agents idempotently by name
  const agentSpecs = [
    {
      name: 'MCP Inventory Assistant',
      description: 'Read/write agent profile used by the TypeScript MCP Server.',
      permissions: AGENT_PROFILES['Inventory Manager'],
      profile: 'Inventory Manager',
    },
    {
      name: 'External Catalog Reader',
      description: 'Read-only agent profile for external catalog and stock monitoring.',
      permissions: AGENT_PROFILES['Inventory Reader'],
      profile: 'Inventory Reader',
    },
  ];

  const newlyCreatedAgentKeys = [];
  for (const spec of agentSpecs) {
    const exists = await Agent.exists({ name: spec.name });
    if (!exists) {
      const creds = Agent.generateApiKey();
      await Agent.create({
        name: spec.name,
        description: spec.description,
        apiKeyHash: creds.apiKeyHash,
        keyPrefix: creds.keyPrefix,
        permissions: spec.permissions,
        profile: spec.profile,
        isActive: true,
        createdBy: adminUser?._id || null,
      });
      newlyCreatedAgentKeys.push({
        name: spec.name,
        profile: spec.profile,
        rawKey: creds.rawKey,
      });
    }
  }

  console.log('[Seed] Idempotent seed completed!');
  console.log(`  - Users added: ${usersCreated} (total in DB: ${await User.countDocuments()})`);
  console.log(`  - Products added: ${productsCreated} (total in DB: ${await Product.countDocuments()})`);
  console.log(`  - Sales added: ${salesCreated} (total in DB: ${await Sale.countDocuments()})`);
  console.log(`  - Inventory History added: ${historyCreated} (total in DB: ${await InventoryHistory.countDocuments()})`);
  if (newlyCreatedAgentKeys.length > 0) {
    console.log('  - Newly created agents (save these one-time API keys):');
    for (const a of newlyCreatedAgentKeys) {
      console.log(`      ${a.name} (${a.profile}): ${a.rawKey}`);
    }
  } else {
    console.log(`  - Agents: already present (total in DB: ${await Agent.countDocuments()})`);
  }

  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error('[Seed Error]', err);
  await mongoose.disconnect();
  process.exit(1);
});
