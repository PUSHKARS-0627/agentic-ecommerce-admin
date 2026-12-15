import { Router } from 'express';
import {
  getSales,
  getDashboard,
  getSummary,
  runDynamicDashboard,
} from '../controllers/salesController.js';
import { authenticateHuman } from '../middleware/auth.js';

const router = Router();

router.use(authenticateHuman);

router.get('/', getSales);
router.get('/dashboard', getDashboard);
router.get('/summary', getSummary);
router.post('/dynamic-dashboard', runDynamicDashboard);

export default router;
