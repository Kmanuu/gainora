import { Router } from 'express';
import { z } from 'zod';
import {
  listInvoices,
  getInvoice,
  createInvoice,
  createInvoiceFromPayment,
  updateInvoice,
  issueInvoice,
  voidInvoice,
  deleteInvoice,
  getInvoicePdf,
  listSeries,
  createSeries,
  updateSeries,
  exportInvoicesCsv,
} from '../controllers/invoice.controller.js';
import { requireAuth, requireCan } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idempotency } from '../middleware/idempotency.js';
import { validateIssueDate, validateDueDate } from '../services/invoiceDateValidation.js';

const router = Router();
router.use(requireAuth);

const lineSchema = z.object({
  description: z.string().min(1),
  quantity: z.number().optional(),
  unitPrice: z.number(),
  vatRate: z.number().min(0).max(100).optional(),
  irpfRate: z.number().min(0).max(100).optional(),
  discount: z.number().min(0).max(100).optional(),
});

// Política de fechas (Verifactu / RD 1007/2023): ver services/invoiceDateValidation.ts
function refineDates(data: { issueDate?: string; dueDate?: string | null }, ctx: z.RefinementCtx) {
  if (data.issueDate !== undefined) {
    const issue = new Date(data.issueDate);
    const issueCheck = validateIssueDate(issue);
    if (!issueCheck.ok) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['issueDate'],
        message: issueCheck.error!,
      });
      return;
    }
    if (data.dueDate !== undefined && data.dueDate !== null) {
      const dueCheck = validateDueDate(new Date(data.dueDate), issue);
      if (!dueCheck.ok) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dueDate'],
          message: dueCheck.error!,
        });
      }
    }
  } else if (data.dueDate !== undefined && data.dueDate !== null) {
    // Sin issueDate explícita, comparamos contra hoy
    const dueCheck = validateDueDate(new Date(data.dueDate), new Date());
    if (!dueCheck.ok) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dueDate'],
        message: dueCheck.error!,
      });
    }
  }
}

const createSchema = z
  .object({
    seriesId: z.string().uuid().optional(),
    clientId: z.string().uuid(),
    contractId: z.string().uuid().nullish(),
    paymentId: z.string().uuid().nullish(),
    issueDate: z.string().optional(),
    dueDate: z.string().nullish(),
    notes: z.string().nullish(),
    lines: z.array(lineSchema).min(1),
  })
  .superRefine(refineDates);

const updateSchema = z
  .object({
    seriesId: z.string().uuid().optional(),
    clientId: z.string().uuid().optional(),
    issueDate: z.string().optional(),
    dueDate: z.string().nullish(),
    notes: z.string().nullish(),
    lines: z.array(lineSchema).optional(),
  })
  .superRefine(refineDates);

const seriesCreateSchema = z.object({
  code: z.string().min(1).max(8),
  name: z.string().min(1),
  nextNumber: z.number().int().min(1).optional(),
  isDefault: z.boolean().optional(),
});

const seriesUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  nextNumber: z.number().int().min(1).optional(),
  isDefault: z.boolean().optional(),
});

// Series
router.get('/series', listSeries);
router.post('/series', requireCan('invoice:write'), validate(seriesCreateSchema), createSeries);
router.patch(
  '/series/:id',
  requireCan('invoice:write'),
  validate(seriesUpdateSchema),
  updateSeries,
);

// Invoices
// IMPORTANTE: rutas estáticas ANTES de las dinámicas (/:id) para que
// /export.csv no caiga en el handler con :id.
router.get('/export.csv', exportInvoicesCsv);
router.get('/', listInvoices);
router.get('/:id', getInvoice);
router.get('/:id/pdf', getInvoicePdf);
router.post(
  '/',
  requireCan('invoice:write'),
  idempotency('invoice.create'),
  validate(createSchema),
  createInvoice,
);
router.post(
  '/from-payment/:paymentId',
  requireCan('invoice:write'),
  idempotency('invoice.create-from-payment'),
  createInvoiceFromPayment,
);
router.patch('/:id', requireCan('invoice:write'), validate(updateSchema), updateInvoice);
router.post('/:id/issue', requireCan('invoice:write'), idempotency('invoice.issue'), issueInvoice);
router.post('/:id/void', requireCan('invoice:void'), idempotency('invoice.void'), voidInvoice);
router.delete('/:id', requireCan('invoice:write'), deleteInvoice);

export default router;
