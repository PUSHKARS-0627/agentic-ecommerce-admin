import { Router } from 'express';
import {
  getProducts,
  getProduct,
  addProduct,
  editProduct,
  removeProduct,
} from '../controllers/productController.js';
import { authenticateHuman, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(authenticateHuman);

router.get('/', getProducts);
router.get('/:id', getProduct);
router.post('/', requireRole('admin'), addProduct);
router.put('/:id', requireRole('admin'), editProduct);
router.delete('/:id', requireRole('admin'), removeProduct);

export default router;
