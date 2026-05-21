import { Router } from 'express';
import { getUpcoming } from '../controllers/fiscalCalendar.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/upcoming', getUpcoming);

export default router;
