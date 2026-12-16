import { Router } from 'express';
import { geocodeLocations, geocodePlace } from '../controllers/cityController.js';

const router = Router();

router.get('/', geocodeLocations);
router.get('/place', geocodePlace);

export default router;
