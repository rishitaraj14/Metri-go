import { Router } from 'express';
import { negotiateFare } from '../controllers/chatController.js';
import { getHealth } from '../controllers/healthController.js';
import { planJourney } from '../controllers/journeyController.js';
import { resolveWorkspace } from '../middleware/workspaceMiddleware.js';
import chatRoutes from './chatRoutes.js';
import cityRoutes from './cityRoutes.js';
import geocodeRoutes from './geocodeRoutes.js';
import journeyRoutes from './journeyRoutes.js';
import placeRoutes from './placeRoutes.js';
import workspaceRoutes from './workspaceRoutes.js';

const apiRouter = Router();

apiRouter.get('/health', getHealth);
apiRouter.use('/cities', cityRoutes);
apiRouter.use('/geocode', geocodeRoutes);
apiRouter.use('/workspace', workspaceRoutes);
apiRouter.post('/plan', resolveWorkspace, planJourney);
apiRouter.use('/journeys', journeyRoutes);
apiRouter.use('/places', placeRoutes);
apiRouter.use('/chat', chatRoutes);
apiRouter.post('/negotiate', resolveWorkspace, negotiateFare);

export default apiRouter;
