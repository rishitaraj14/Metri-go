import { Router } from 'express';
import { clearChat, listChat, sendChat } from '../controllers/chatController.js';
import { resolveWorkspace } from '../middleware/workspaceMiddleware.js';

const router = Router();

router.use(resolveWorkspace);
router.get('/', listChat);
router.post('/', sendChat);
router.delete('/', clearChat);

export default router;
