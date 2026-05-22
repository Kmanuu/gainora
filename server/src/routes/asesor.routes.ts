// ============================================================================
// asesor.routes.ts — Modo asesor B2B2C (Diego TAM x10)
// ============================================================================

import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  postInvitation,
  postAcceptInvitation,
  getAccessibleClients,
  deleteAccess,
  postSwitchTenant,
} from '../controllers/asesor.controller.js';

const router = Router();

router.post('/invitations', requireAuth, postInvitation);
router.post('/invitations/:token/accept', requireAuth, postAcceptInvitation);
router.get('/clients', requireAuth, getAccessibleClients);
router.delete('/access/:accessId', requireAuth, deleteAccess);
router.post('/switch-tenant', requireAuth, postSwitchTenant);

export default router;
