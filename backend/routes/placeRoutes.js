import { Router } from 'express';
import { createPlace, deletePlace, listPlaces } from '../controllers/placeController.js';
import { resolveWorkspace } from '../middleware/workspaceMiddleware.js';

const router = Router();

router.use(resolveWorkspace);
router.get('/', listPlaces);
router.post('/', createPlace);
router.delete('/:id', deletePlace);

export default router;
