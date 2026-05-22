// ============================================================================
// snapExpense.routes.ts — Endpoint Snap-Gasto (M0.2)
// ============================================================================

import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middleware/auth.js';
import { postSnap } from '../controllers/snapExpense.controller.js';

const router = Router();

// Rate limit más agresivo que el del chat: una foto pesa, el flujo es
// "tomar foto → ver preview → corregir → guardar" — 10/min es suficiente
// para uso humano normal y previene abusos.
const snapLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { message: 'Demasiadas fotos seguidas. Espera unos segundos.' } },
});

router.post('/', requireAuth, snapLimiter, postSnap);

export default router;
