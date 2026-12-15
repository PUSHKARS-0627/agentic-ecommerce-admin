import { Router } from 'express';
import {
  listAgents,
  createAgent,
  updateAgent,
  rotateAgentKey,
} from '../controllers/agentController.js';
import { authenticateHuman, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(authenticateHuman, requireRole('admin'));

router.get('/', listAgents);
router.post('/', createAgent);
router.patch('/:id', updateAgent);
router.post('/:id/rotate-key', rotateAgentKey);

export default router;
