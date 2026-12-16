import { Router } from 'express';
import { listCities, resolveCity } from '../controllers/cityController.js';

const router = Router();

router.get('/', listCities);
router.get('/resolve', resolveCity);

export default router;
