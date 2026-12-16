import { Router } from 'express';
import {
  deleteJourney,
  listJourneys,
  refreshJourneyInsights,
  updateJourney,
} from '../controllers/journeyController.js';
import { resolveWorkspace } from '../middleware/workspaceMiddleware.js';

const router = Router();

router.use(resolveWorkspace);
router.get('/', listJourneys);
router.post('/:id/insights/refresh', refreshJourneyInsights);
router.patch('/:id', updateJourney);
router.delete('/:id', deleteJourney);

export default router;
