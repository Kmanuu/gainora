// ============================================================================
// verifactu.routes.ts — Envío Verifactu a AEAT (requiere plan PRO+)
// ============================================================================

import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireFeature } from '../middleware/requireFeature.js';
import { submitVerifactu, listVerifactuSubmissions } from '../controllers/verifactu.controller.js';

const router = Router();

router.use(requireAuth);
router.use(requireFeature('verifactu-real'));

router.post('/invoices/:invoiceId/submit', submitVerifactu);
router.get('/invoices/:invoiceId/submissions', listVerifactuSubmissions);

export default router;
