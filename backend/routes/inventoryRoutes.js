import { Router } from 'express';
import {
  getInventory,
  getLowStock,
  adjustStock,
  getHistory,
} from '../controllers/inventoryController.js';
import { authenticateHuman, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(authenticateHuman);

router.get('/', getInventory);
router.get('/low-stock', getLowStock);
router.get('/history', getHistory);
router.post('/update', requireRole('admin', 'inventory_manager'), adjustStock);

export default router;
