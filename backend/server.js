import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { authenticateHuman } from './middleware/auth.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import productRoutes from './routes/productRoutes.js';
import inventoryRoutes from './routes/inventoryRoutes.js';
import salesRoutes from './routes/salesRoutes.js';
import excelRoutes from './routes/excelRoutes.js';
import assistantRoutes from './routes/assistantRoutes.js';
import agentAdminRoutes from './routes/agentAdminRoutes.js';
import agentApiRoutes from './routes/agentApiRoutes.js';
import { Agent } from './models/Agent.js';
import { Product } from './models/Product.js';
import { Sale } from './models/Sale.js';
import { User } from './models/User.js';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const normalizedOrigin = origin.replace(/\/+$/, '');
      if (env.frontendUrls.includes('*') || env.frontendUrls.includes(normalizedOrigin)) {
        return callback(null, true);
      }
      if (env.nodeEnv !== 'production' && normalizedOrigin.startsWith('http://localhost:')) {
        return callback(null, true);
      }
      return callback(new Error(`CORS origin denied: ${origin}`));
    },
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

app.get('/api/health', (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    success: dbReady,
    status: dbReady ? 'ok' : 'degraded',
    database: dbReady ? 'connected' : 'disconnected',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/settings/status', authenticateHuman, async (req, res, next) => {
  try {
    const [productsCount, salesCount, usersCount, activeAgentsCount] = await Promise.all([
      Product.countDocuments(),
      Sale.countDocuments(),
      User.countDocuments(),
      Agent.countDocuments({ isActive: true }),
    ]);

    const geminiConfigured =
      Boolean(env.geminiApiKey) &&
      env.geminiApiKey !== 'your_google_gemini_api_key_here';

    res.json({
      success: true,
      data: {
        databaseConnected: mongoose.connection.readyState === 1,
        geminiConfigured,
        geminiModel: env.geminiModel,
        environment: env.nodeEnv,
        counts: {
          products: productsCount,
          sales: salesCount,
          users: usersCount,
          activeAgents: activeAgentsCount,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/excel', excelRoutes);
app.use('/api/assistant', assistantRoutes);
app.use('/api/agents', agentAdminRoutes);
app.use('/api/agent', agentApiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

async function startServer() {
  try {
    await connectDB();
    console.log('[DB] Connected to MongoDB');
    app.listen(env.port, () => {
      console.log(`[API] Server running on port ${env.port} (${env.nodeEnv})`);
    });
  } catch (err) {
    console.error('[Startup Error]', err.message);
    process.exit(1);
  }
}

if (process.env.NO_LISTEN !== 'true') {
  startServer();
}

export default app;
