import { Router } from 'express';
import { checkZoneAndServices, listActiveZones } from '../controllers/serviceController.js';

const router = Router();

router.get('/availability', checkZoneAndServices);
router.get('/zones', listActiveZones);

export default router;