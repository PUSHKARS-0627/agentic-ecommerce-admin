import { Router } from 'express';
import {
  login,
  getMe,
  updateProfile,
  listUsers,
  createUser,
  updateUser,
} from '../controllers/authController.js';
import { authenticateHuman, requireRole } from '../middleware/auth.js';

const router = Router();

router.post('/login', login);
router.get('/me', authenticateHuman, getMe);
router.patch('/profile', authenticateHuman, updateProfile);

router.get('/users', authenticateHuman, requireRole('admin'), listUsers);
router.post('/users', authenticateHuman, requireRole('admin'), createUser);
router.patch('/users/:id', authenticateHuman, requireRole('admin'), updateUser);

export default router;
