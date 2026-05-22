// ============================================================================
// auditLog.routes.ts — Endpoint para visualizar el audit log (V1.3 UI)
// ============================================================================

import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getAuditLog } from '../controllers/auditLog.controller.js';

const router = Router();

router.get('/', requireAuth, getAuditLog);

export default router;
