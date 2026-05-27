// ============================================================================
// billing.routes.ts — Suscripciones Stripe
// ============================================================================
// Nota: la ruta /webhook se monta APARTE en server.ts antes de express.json()
// porque necesita el body crudo (Buffer) para validar la firma. Aquí solo
// quedan las rutas autenticadas que usan JSON normal.
// ============================================================================

import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getBillingMe, postCheckout, postPortal } from '../controllers/billing.controller.js';

const router = Router();

router.use(requireAuth);

router.get('/me', getBillingMe);
router.post('/checkout', postCheckout);
router.post('/portal', postPortal);

export default router;
