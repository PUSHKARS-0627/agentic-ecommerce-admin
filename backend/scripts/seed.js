import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { Sale } from '../models/Sale.js';
import { InventoryHistory } from '../models/InventoryHistory.js';
import { Agent, AGENT_PROFILES } from '../models/Agent.js';
import { DEMO_PRODUCTS, buildDemoSales } from './seedData.js';

async function seed() {
  console.log('[Seed] Connecting to MongoDB...');
  await connectDB();

  // Clear existing collections for clean repeatable seeding
  await Promise.all([
    User.deleteMany({}),
    Product.deleteMany({}),
    Sale.deleteMany({}),
    InventoryHistory.deleteMany({}),
    Agent.deleteMany({}),
  ]);

  // 1. Seed Demo Users (Admin, Inventory Manager, Analyst)
  const [adminHash, invHash, analystHash] = await Promise.all([
    User.hashPassword('Admin@123'),
    User.hashPassword('Inventory@123'),
    User.hashPassword('Analyst@123'),
  ]);

  const users = await User.insertMany([
    {
      name: 'Alex Mercer',
      email: 'admin@athleticdemo.com',
      passwordHash: adminHash,
      role: 'admin',
      isActive: true,
    },
    {
      name: 'Jordan Chen',
      email: 'inventory@athleticdemo.com',
      passwordHash: invHash,
      role: 'inventory_manager',
      isActive: true,
    },
    {
      name: 'Samira Patel',
      email: 'analyst@athleticdemo.com',
      passwordHash: analystHash,
      role: 'analyst',
      isActive: true,
    },
  ]);

  const adminUser = users[0];

  // 2. Seed Products (22 products across 5 categories)
  const createdProducts = [];
  for (const item of DEMO_PRODUCTS) {
    const product = await Product.create({
      ...item,
      sourceType: 'demonstration',
    });
    createdProducts.push(product);
  }

  const productsBySku = new Map(createdProducts.map((p) => [p.sku, p]));

  // 3. Seed Sales (36 records across last ~6 months)
  const salesDocs = buildDemoSales(productsBySku);
  await Sale.insertMany(salesDocs);

  // 4. Seed Initial Inventory History records
  const historyDocs = createdProducts.slice(0, 10).map((p, idx) => ({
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

  // 5. Seed Demo Agents (one Inventory Manager agent + one Inventory Reader agent)
  const managerCreds = Agent.generateApiKey();
  const readerCreds = Agent.generateApiKey();

  await Agent.insertMany([
    {
      name: 'MCP Inventory Assistant',
      description: 'Read/write agent profile used by the local TypeScript MCP Server.',
      apiKeyHash: managerCreds.apiKeyHash,
      keyPrefix: managerCreds.keyPrefix,
      permissions: AGENT_PROFILES['Inventory Manager'],
      profile: 'Inventory Manager',
      isActive: true,
      createdBy: adminUser._id,
    },
    {
      name: 'External Catalog Reader',
      description: 'Read-only agent profile for external catalog and stock monitoring.',
      apiKeyHash: readerCreds.apiKeyHash,
      keyPrefix: readerCreds.keyPrefix,
      permissions: AGENT_PROFILES['Inventory Reader'],
      profile: 'Inventory Reader',
      isActive: true,
      createdBy: adminUser._id,
    },
  ]);

  console.log('[Seed] Database seeded successfully!');
  console.log(`  - Users: ${users.length}`);
  console.log(`  - Products: ${createdProducts.length}`);
  console.log(`  - Sales: ${salesDocs.length}`);
  console.log(`  - Inventory History: ${historyDocs.length}`);
  console.log('  - Demo Agents created (one-time API keys for local testing):');
  console.log(`      MCP Inventory Assistant (Inventory Manager): ${managerCreds.rawKey}`);
  console.log(`      External Catalog Reader (Inventory Reader):  ${readerCreds.rawKey}`);

  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error('[Seed Error]', err);
  await mongoose.disconnect();
  process.exit(1);
});
