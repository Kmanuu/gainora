// ============================================================================
// assistant.routes.ts — Endpoints del asistente IA de Gainora
// ============================================================================
// Endpoints:
//   GET  /status              → estado de la IA (configurada / mock)
//   GET  /starters            → preguntas sugeridas contextuales
//   GET  /insights            → insights del dashboard (30 min caché)
//   GET  /alerts              → alertas proactivas de negocio
//   GET  /tax-explain         → narración IA del resumen fiscal trimestral
//   GET  /client/:id/analysis → análisis IA de un cliente específico
//   POST /chat                → chat conversacional con contexto real del tenant
//   POST /review-invoice      → revisión proactiva de una factura borrador
// ============================================================================

import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { complete, completeStream, isConfigured, getModelName } from '../services/llm/provider.js';
import { buildAssistantSystem } from '../services/llm/promptBuilder.js';
import { buildTenantAiContext } from '../services/llm/tenantContextBuilder.js';
import { reviewInvoiceWithAI } from '../services/llm/invoiceAiReview.js';
import { generateNightlyInsights } from '../services/llm/aiNightlyInsights.js';
import {
  getCachedInsights,
  setCachedInsights,
  getCacheAge,
} from '../services/llm/insightsCache.js';
import { checkRate, recordHit } from '../services/llm/rateLimit.js';
import { buildContextualStarters } from '../services/llm/contextualStarters.js';
import { getProactiveAlerts } from '../services/llm/aiProactiveAlerts.js';
import { explainTaxSummary } from '../services/llm/aiTaxExplainer.js';
import { analyzeClient } from '../services/llm/aiClientAnalysis.js';
import { computeTaxSummary } from '../controllers/dashboard.controller.js';

const router = Router();

// ---------------------------------------------------------------------------
// Schemas de validación
// ---------------------------------------------------------------------------

const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(4000),
      }),
    )
    .min(1)
    .max(20),
  stream: z.boolean().optional(),
});

const reviewInvoiceSchema = z.object({
  clientName: z.string().optional(),
  clientTaxId: z.string().optional(),
  clientTaxRegime: z.enum(['NATIONAL', 'EU_INTRA', 'NON_EU']),
  clientHasSurcharge: z.boolean().optional(),
  issueDate: z.string().min(8),
  dueDate: z.string().optional(),
  lines: z
    .array(
      z.object({
        description: z.string(),
        quantity: z.number().positive(),
        unitPrice: z.number(),
        vatRate: z.number().min(0).max(100),
        irpfRate: z.number().min(0).max(100),
        surchargeRate: z.number().min(0).max(100).optional(),
        discount: z.number().min(0).max(100).optional(),
      }),
    )
    .min(1),
  subtotalNet: z.number(),
  totalVat: z.number(),
  totalIrpf: z.number(),
  totalGross: z.number(),
  isRectification: z.boolean().optional(),
  rectificationReason: z.string().optional(),
  notes: z.string().optional(),
  accumulatedClientAmountThisYear: z.number().optional(),
});

// ---------------------------------------------------------------------------
// GET /starters — sugerencias contextuales personalizadas
// ---------------------------------------------------------------------------

router.get('/starters', requireAuth, async (req: Request, res: Response) => {
  const user = req.user as { id?: string } | undefined;
  const userId = user?.id ?? 'anonymous';
  const tenantId = (req as Request & { tenant?: { id?: string } }).tenant?.id;

  const ctx = tenantId ? await buildTenantAiContext(tenantId, userId) : {};

  const starters = buildContextualStarters(ctx);
  res.json({ starters });
});

// ---------------------------------------------------------------------------
// GET /status
// ---------------------------------------------------------------------------

router.get('/status', requireAuth, (_req: Request, res: Response) => {
  res.json({
    configured: isConfigured(),
    model: getModelName(),
    mockMode: !isConfigured(),
  });
});

// ---------------------------------------------------------------------------
// GET /alerts — alertas proactivas de negocio
// ---------------------------------------------------------------------------

router.get('/alerts', requireAuth, async (req: Request, res: Response) => {
  const tenantId = (req as Request & { tenant?: { id?: string } }).tenant?.id;
  if (!tenantId) {
    res.status(400).json({ error: 'Tenant no identificado' });
    return;
  }
  try {
    const result = await getProactiveAlerts(tenantId);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Error' });
  }
});

// ---------------------------------------------------------------------------
// GET /tax-explain — narración IA del resumen fiscal trimestral
// ---------------------------------------------------------------------------

router.get('/tax-explain', requireAuth, async (req: Request, res: Response) => {
  const tenantId = (req as Request & { tenant?: { id?: string; plan?: string } }).tenant?.id;
  const plan = (req as Request & { tenant?: { plan?: string } }).tenant?.plan ?? 'STARTER';

  if (!tenantId) {
    res.status(400).json({ error: 'Tenant no identificado' });
    return;
  }

  const yearStr = String(req.query.year ?? new Date().getFullYear());
  const quarterStr = String(req.query.quarter ?? Math.floor(new Date().getMonth() / 3) + 1);
  const year = parseInt(yearStr, 10);
  const quarter = Math.min(4, Math.max(1, parseInt(quarterStr, 10)));

  if (!Number.isFinite(year)) {
    res.status(400).json({ error: 'Año inválido' });
    return;
  }

  try {
    const [taxData, tenantCtx] = await Promise.all([
      computeTaxSummary(tenantId, year, quarter),
      buildTenantAiContext(tenantId),
    ]);
    const explanation = await explainTaxSummary(
      taxData,
      tenantCtx.tenantName ?? 'tu negocio',
      plan,
    );
    res.json(explanation);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Error al explicar' });
  }
});

// ---------------------------------------------------------------------------
// GET /client/:clientId/analysis — análisis IA de un cliente específico
// ---------------------------------------------------------------------------

router.get('/client/:clientId/analysis', requireAuth, async (req: Request, res: Response) => {
  const tenantId = (req as Request & { tenant?: { id?: string } }).tenant?.id;
  if (!tenantId) {
    res.status(400).json({ error: 'Tenant no identificado' });
    return;
  }

  const clientId = String(req.params.clientId ?? '');
  if (!clientId) {
    res.status(400).json({ error: 'clientId requerido' });
    return;
  }

  try {
    const analysis = await analyzeClient(tenantId, clientId);
    if (!analysis) {
      res.status(404).json({ error: 'Cliente no encontrado' });
      return;
    }
    res.json(analysis);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Error al analizar' });
  }
});

// ---------------------------------------------------------------------------
// GET /insights — análisis IA del negocio (30 min caché)
// ---------------------------------------------------------------------------

router.get('/insights', requireAuth, async (req: Request, res: Response) => {
  const tenantId = (req as Request & { tenant?: { id?: string } }).tenant?.id;
  if (!tenantId) {
    res.status(400).json({ error: 'Tenant no identificado' });
    return;
  }

  const cached = getCachedInsights(tenantId);
  if (cached) {
    const ageMs = getCacheAge(tenantId) ?? 0;
    res.json({ ...cached, cachedAgo: Math.floor(ageMs / 1000) });
    return;
  }

  try {
    const insights = await generateNightlyInsights(tenantId);
    setCachedInsights(tenantId, insights);
    res.json({ ...insights, cachedAgo: 0 });
  } catch (err) {
    res
      .status(500)
      .json({ error: err instanceof Error ? err.message : 'Error al generar insights' });
  }
});

// ---------------------------------------------------------------------------
// POST /chat — chat con contexto real del tenant
// ---------------------------------------------------------------------------

router.post('/chat', requireAuth, validate(chatSchema), async (req: Request, res: Response) => {
  const user = req.user as { id?: string; tenantId?: string; fullName?: string } | undefined;
  const userId = user?.id ?? 'anonymous';
  const tenantId = (req as Request & { tenant?: { id?: string; plan?: string } }).tenant?.id;
  const plan = (req as Request & { tenant?: { plan?: string } }).tenant?.plan ?? 'STARTER';

  const rate = checkRate(userId, plan);
  if (!rate.allowed) {
    res.status(429).json({
      error: 'Has alcanzado el límite diario de consultas de tu plan.',
      remaining: 0,
      limit: rate.limit,
      resetAt: new Date(rate.resetAt).toISOString(),
      upgradeHint:
        plan === 'STARTER' || plan === 'FREE'
          ? 'Mejora a Essential (20/día) o Pro (200/día) desde `/ajustes/plan`.'
          : undefined,
    });
    return;
  }

  const { messages, stream } = req.body as z.infer<typeof chatSchema>;

  // Construir contexto dinámico del tenant (degradación graciosa si la BD falla)
  const tenantCtx = tenantId
    ? await buildTenantAiContext(tenantId, userId)
    : { userName: user?.fullName };

  const systemPrompt = buildAssistantSystem(tenantCtx);

  recordHit(userId, plan);

  if (stream) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    try {
      for await (const chunk of completeStream({ systemPrompt, messages })) {
        res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
      }
      res.write('data: [DONE]\n\n');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'error';
      res.write(`data: ${JSON.stringify({ error: msg })}\n\n`);
    } finally {
      res.end();
    }
    return;
  }

  try {
    const result = await complete({ systemPrompt, messages });
    res.json({
      text: result.text,
      model: result.model,
      isMock: result.isMock,
      tokensIn: result.tokensIn,
      tokensOut: result.tokensOut,
      rateLimit: {
        remaining: rate.remaining - 1,
        limit: rate.limit,
        resetAt: new Date(rate.resetAt).toISOString(),
      },
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Error LLM' });
  }
});

// ---------------------------------------------------------------------------
// POST /review-invoice — revisión IA de una factura borrador
// ---------------------------------------------------------------------------

router.post(
  '/review-invoice',
  requireAuth,
  validate(reviewInvoiceSchema),
  async (req: Request, res: Response) => {
    const user = req.user as { id?: string } | undefined;
    const userId = user?.id ?? 'anonymous';
    const plan = (req as Request & { tenant?: { plan?: string } }).tenant?.plan ?? 'STARTER';

    const rate = checkRate(userId + ':review', plan);
    if (!rate.allowed) {
      res.status(429).json({
        error: 'Has alcanzado el límite diario de revisiones IA de tu plan.',
        remaining: 0,
        limit: rate.limit,
        resetAt: new Date(rate.resetAt).toISOString(),
      });
      return;
    }

    const input = req.body as z.infer<typeof reviewInvoiceSchema>;

    // Leer configuración IRPF del tenant para enriquecer la revisión
    let tenantConfiguredIrpfRate: number | undefined;
    const tenantId = (req as Request & { tenant?: { id?: string } }).tenant?.id;
    if (tenantId) {
      try {
        const ctx = await buildTenantAiContext(tenantId);
        tenantConfiguredIrpfRate = ctx.irpfRate;
      } catch {
        // no-op
      }
    }

    recordHit(userId + ':review', plan);

    try {
      const result = await reviewInvoiceWithAI({
        ...input,
        tenantConfiguredIrpfRate,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error al revisar' });
    }
  },
);

export default router;
