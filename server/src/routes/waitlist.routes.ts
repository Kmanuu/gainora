// ============================================================================
// waitlist.routes.ts — Lista de espera /pricing (Diego)
// ============================================================================

import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { postSubscribe } from '../controllers/waitlist.controller.js';

const router = Router();

// Rate limit estricto: 5 emails por IP por hora. El endpoint es público sin
// auth — necesitamos protegerlo de scrapers / spam. Combinado con el limiter
// global del API ya filtramos lo grueso, este lo refina.
const subscribeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      message: 'Demasiadas suscripciones desde tu IP. Espera unos minutos.',
    },
  },
});

router.post('/', subscribeLimiter, postSubscribe);

export default router;
