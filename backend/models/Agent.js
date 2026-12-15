import mongoose from 'mongoose';
import crypto from 'crypto';

export const AGENT_PERMISSIONS = [
  'read:products',
  'read:inventory',
  'write:inventory',
  'read:sales',
];

export const AGENT_PROFILES = {
  'Inventory Reader': ['read:products', 'read:inventory'],
  'Inventory Manager': ['read:products', 'read:inventory', 'write:inventory'],
  'Sales Analyst': ['read:products', 'read:sales'],
  'Full Read-Only': ['read:products', 'read:inventory', 'read:sales'],
};

const agentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Agent name is required'],
      unique: true,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
    apiKeyHash: {
      type: String,
      required: true,
      select: false,
    },
    keyPrefix: {
      type: String,
      required: true,
    },
    permissions: {
      type: [String],
      enum: AGENT_PERMISSIONS,
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Agent must have at least one permission',
      },
    },
    profile: {
      type: String,
      default: 'Custom',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastUsedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

agentSchema.statics.generateApiKey = function generateApiKey() {
  const rawToken = crypto.randomBytes(24).toString('hex');
  const rawKey = `agk_${rawToken}`;
  const keyPrefix = `${rawKey.slice(0, 12)}...`;
  const apiKeyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
  return { rawKey, keyPrefix, apiKeyHash };
};

agentSchema.statics.hashApiKey = function hashApiKey(rawKey) {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
};

export const Agent = mongoose.model('Agent', agentSchema);
