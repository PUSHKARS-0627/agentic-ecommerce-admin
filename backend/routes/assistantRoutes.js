import { Router } from 'express';
import {
  getAssistantStatus,
  handlePrompt,
  confirmOperation,
} from '../controllers/assistantController.js';
import { authenticateHuman } from '../middleware/auth.js';
import { uploadSpreadsheet } from '../middleware/upload.js';

const router = Router();

router.use(authenticateHuman);

router.get('/status', getAssistantStatus);
router.post('/prompt', uploadSpreadsheet.single('file'), handlePrompt);
router.post('/confirm', confirmOperation);

export default router;
