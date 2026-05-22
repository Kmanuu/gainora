import { Router } from 'express';
import {
  getMetrics,
  getProjection,
  getCollectionsHealth,
  getTaxSummary,
  getTaxBreakdown,
  getTaxModelPdf,
  getModel390,
  getModel349,
  getModel100,
} from '../controllers/dashboard.controller.js';
import { requireAuth, requireCan } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

// Todos los KPIs financieros del tenant (tarifa real, MRR, beneficio,
// proyección, salud de cobros, resumen fiscal) requieren `dashboard:financials`.
// EMPLOYEE y VIEWER reciben 403 — la UI les sirve un dashboard reducido.
const financials = requireCan('dashboard:financials');

router.get('/', financials, getMetrics);
router.get('/projection', financials, getProjection);
router.get('/collections-health', financials, getCollectionsHealth);
router.get('/tax-summary', financials, getTaxSummary);
router.get('/tax-summary/breakdown', financials, getTaxBreakdown);
router.get('/tax-summary/390', financials, getModel390);
router.get('/tax-summary/349', financials, getModel349);
router.get('/tax-summary/100', financials, getModel100);
router.get('/tax-summary/:model/pdf', financials, getTaxModelPdf);

export default router;
