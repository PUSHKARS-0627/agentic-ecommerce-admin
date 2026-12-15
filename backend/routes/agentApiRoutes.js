import { Router } from 'express';
import {
  agentGetProducts,
  agentGetProductById,
  agentGetInventory,
  agentGetLowStock,
  agentGetSales,
  agentUpdateInventory,
} from '../controllers/agentController.js';
import { authenticateAgent, requireAgentPermission } from '../middleware/auth.js';

const router = Router();

router.use(authenticateAgent);

router.get('/products', requireAgentPermission('read:products'), agentGetProducts);
router.get('/products/:id', requireAgentPermission('read:products'), agentGetProductById);
router.get('/inventory', requireAgentPermission('read:inventory'), agentGetInventory);
router.get('/inventory/low-stock', requireAgentPermission('read:inventory'), agentGetLowStock);
router.get('/sales', requireAgentPermission('read:sales'), agentGetSales);
router.post('/inventory/update', requireAgentPermission('write:inventory'), agentUpdateInventory);

export default router;
