import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Agent } from '../models/Agent.js';
import { ApiError } from './errorHandler.js';

export async function authenticateHuman(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new ApiError(401, 'Authentication required. Missing Bearer token.');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new ApiError(401, 'Authentication required. Empty token.');
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtSecret);
    } catch {
      throw new ApiError(401, 'Invalid or expired authentication token.');
    }

    const user = await User.findById(decoded.sub).select('-passwordHash');
    if (!user) {
      throw new ApiError(401, 'User account no longer exists.');
    }
    if (!user.isActive) {
      throw new ApiError(403, 'Your account has been deactivated. Contact an administrator.');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(
          403,
          `Access denied. Required role: ${allowedRoles.join(' or ')}. Current role: ${req.user.role}.`
        )
      );
    }
    next();
  };
}

export async function authenticateAgent(req, res, next) {
  try {
    let rawKey = req.headers['x-api-key'];
    if (!rawKey && req.headers.authorization?.startsWith('Bearer ')) {
      rawKey = req.headers.authorization.slice(7).trim();
    }

    if (!rawKey || typeof rawKey !== 'string') {
      throw new ApiError(401, 'Agent API key required via X-API-Key header or Bearer token.');
    }

    const apiKeyHash = Agent.hashApiKey(rawKey.trim());
    const agent = await Agent.findOne({ apiKeyHash });

    if (!agent) {
      throw new ApiError(401, 'Invalid agent API key.');
    }
    if (!agent.isActive) {
      throw new ApiError(403, 'Agent credentials are deactivated or revoked.');
    }

    Agent.updateOne({ _id: agent._id }, { $set: { lastUsedAt: new Date() } }).catch(() => {});

    req.agent = agent;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAgentPermission(...requiredPermissions) {
  return (req, res, next) => {
    if (!req.agent) {
      return next(new ApiError(401, 'Agent authentication required.'));
    }

    const missing = requiredPermissions.filter(
      (perm) => !req.agent.permissions.includes(perm)
    );

    if (missing.length > 0) {
      return next(
        new ApiError(
          403,
          `Agent "${req.agent.name}" lacks required permission(s): ${missing.join(', ')}.`
        )
      );
    }
    next();
  };
}
