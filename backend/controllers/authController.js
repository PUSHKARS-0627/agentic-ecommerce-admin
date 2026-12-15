import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, USER_ROLES } from '../models/User.js';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';

function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      email: user.email,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    throw new ApiError(400, 'Email and password are required.');
  }

  const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select(
    '+passwordHash'
  );

  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Account is deactivated. Please contact an administrator.');
  }

  const valid = await user.comparePassword(String(password));
  if (!valid) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signToken(user);

  res.json({
    success: true,
    data: {
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        lastLoginAt: user.lastLoginAt,
      },
    },
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: {
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        isActive: req.user.isActive,
        lastLoginAt: req.user.lastLoginAt,
        createdAt: req.user.createdAt,
      },
    },
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name } = req.body || {};

  if (req.body?.role !== undefined || req.body?.isActive !== undefined) {
    throw new ApiError(
      403,
      'You cannot change your own role or account status through profile editing.'
    );
  }

  if (!name || !String(name).trim()) {
    throw new ApiError(400, 'Name is required.');
  }

  const updated = await User.findByIdAndUpdate(
    req.user._id,
    { $set: { name: String(name).trim() } },
    { new: true, runValidators: true }
  ).select('-passwordHash');

  res.json({
    success: true,
    data: {
      user: {
        id: updated._id,
        name: updated.name,
        email: updated.email,
        role: updated.role,
        isActive: updated.isActive,
      },
    },
  });
});

export const listUsers = asyncHandler(async (req, res) => {
  const users = await User.find()
    .select('-passwordHash')
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    data: {
      items: users.map((u) => ({
        id: u._id,
        name: u.name,
        email: u.email,
        role: u.role,
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
      })),
    },
  });
});

export const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role = 'analyst', isActive = true } = req.body || {};

  if (!name || !email || !password) {
    throw new ApiError(400, 'Name, email, and password are required.');
  }
  if (String(password).length < 6) {
    throw new ApiError(400, 'Password must be at least 6 characters.');
  }
  if (!USER_ROLES.includes(role)) {
    throw new ApiError(400, `Invalid role. Allowed roles: ${USER_ROLES.join(', ')}`);
  }

  const passwordHash = await User.hashPassword(String(password));
  const user = await User.create({
    name: String(name).trim(),
    email: String(email).toLowerCase().trim(),
    passwordHash,
    role,
    isActive: Boolean(isActive),
  });

  res.status(201).json({
    success: true,
    data: {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
      },
    },
  });
});

export const updateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, role, isActive } = req.body || {};

  const target = await User.findById(id).select('-passwordHash');
  if (!target) {
    throw new ApiError(404, 'User not found.');
  }

  if (target._id.toString() === req.user._id.toString()) {
    if (role !== undefined && role !== target.role) {
      throw new ApiError(403, 'Administrators cannot downgrade or alter their own role.');
    }
    if (isActive === false) {
      throw new ApiError(403, 'Administrators cannot deactivate their own active account.');
    }
  }

  if (name !== undefined) {
    if (!String(name).trim()) throw new ApiError(400, 'Name cannot be empty.');
    target.name = String(name).trim();
  }
  if (role !== undefined) {
    if (!USER_ROLES.includes(role)) {
      throw new ApiError(400, `Invalid role. Allowed: ${USER_ROLES.join(', ')}`);
    }
    target.role = role;
  }
  if (isActive !== undefined) {
    target.isActive = Boolean(isActive);
  }

  await target.save();

  res.json({
    success: true,
    data: {
      user: {
        id: target._id,
        name: target.name,
        email: target.email,
        role: target.role,
        isActive: target.isActive,
        lastLoginAt: target.lastLoginAt,
        createdAt: target.createdAt,
      },
    },
  });
});
