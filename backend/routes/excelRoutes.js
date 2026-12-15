import { Router } from 'express';
import {
  uploadInventory,
  downloadInventory,
  downloadSales,
} from '../controllers/excelController.js';
import { authenticateHuman, requireRole } from '../middleware/auth.js';
import { uploadSpreadsheet } from '../middleware/upload.js';

const router = Router();

router.use(authenticateHuman);

router.post(
  '/inventory/upload',
  requireRole('admin', 'inventory_manager'),
  uploadSpreadsheet.single('file'),
  uploadInventory
);
router.get('/inventory/export', downloadInventory);
router.get('/sales/export', downloadSales);

export default router;
