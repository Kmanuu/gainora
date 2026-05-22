// ============================================================================
// ai.routes.ts — Endpoints del asistente IA conversacional (A1.8)
// ============================================================================

import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middleware/auth.js';
import { postAsk, getStatus } from '../controllers/ai.controller.js';

const router = Router();

// Rate limiter específico: 20 preguntas / minuto por usuario. La API REST
// de Gemini Flash es generosa pero queremos evitar bucles infinitos en el
// frontend (auto-resend en error, etc.) que vacíen la cuota gratuita.
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { message: 'Demasiadas preguntas seguidas. Espera unos segundos.' } },
});

// Status es sólo de lectura y sin rate limit dedicado — el limiter global
// del API ya protege contra abuso. Devuelve el mismo dato a cualquier usuario.
router.get('/status', requireAuth, getStatus);

router.post('/ask', requireAuth, aiLimiter, postAsk);

export default router;
