import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/agentic_ecommerce',
  jwtSecret: process.env.JWT_SECRET || 'dev_insecure_change_me_before_production_32chars',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  frontendUrls: (process.env.FRONTEND_URL || 'http://localhost:5173,http://localhost:5000')
    .split(',')
    .map((u) => u.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  nodeEnv: process.env.NODE_ENV || 'development',
};

if (env.nodeEnv === 'production') {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI environment variable is required in production.');
  }
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.startsWith('dev_insecure')) {
    throw new Error('A strong JWT_SECRET environment variable is required in production.');
  }
}
