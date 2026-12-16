import { Router } from 'express';
import { getWorkspace, updateWorkspace } from '../controllers/workspaceController.js';
import { resolveWorkspace } from '../middleware/workspaceMiddleware.js';

const router = Router();

router.use(resolveWorkspace);
router.get('/', getWorkspace);
router.patch('/', updateWorkspace);

export default router;
