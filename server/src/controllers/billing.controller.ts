// ============================================================================
// billing.controller.ts — Endpoints de suscripción Stripe
// ============================================================================
// POST /api/v1/billing/checkout    → URL Stripe Checkout (autenticado)
// POST /api/v1/billing/portal      → URL Customer Portal (autenticado)
// GET  /api/v1/billing/me          → suscripción actual + features/limits
// POST /api/v1/billing/webhook     → ingest Stripe (NO auth, raw body, firma)
// ============================================================================

import type { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { env } from '../config/env.js';
import { getStripeProvider } from '../config/billing.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  BillingError,
  handleWebhookEvent,
  startCheckout,
  startPortal,
} from '../services/billing/billingService.js';
import { PLAN_CONFIG } from '../services/billing/planConfig.js';
import { listFeaturesForPlan, QUANTITATIVE_LIMITS } from '../../../shared/features.js';
import type { SubscriptionPlan, BillingInterval } from '@prisma/client';

const PLAN_VALUES = ['ESSENTIAL', 'PRO', 'MAX'] as const satisfies readonly SubscriptionPlan[];
const INTERVAL_VALUES = ['MONTHLY', 'YEARLY'] as const satisfies readonly BillingInterval[];

const checkoutSchema = z.object({
  plan: z.enum(PLAN_VALUES),
  interval: z.enum(INTERVAL_VALUES),
  trialDays: z.number().int().min(0).max(30).optional(),
});

const portalSchema = z.object({
  returnUrl: z.string().url().optional(),
});

function requireProviderOrThrow() {
  const provider = getStripeProvider();
  if (!provider) {
    throw new AppError(
      503,
      'El servicio de pagos no está configurado en este entorno (faltan STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET).',
    );
  }
  return provider;
}

function appPublicUrl(): string {
  return env.CLIENT_URL_PROD || env.CLIENT_URL;
}

function billingErrorToHttp(err: BillingError): AppError {
  switch (err.code) {
    case 'CANNOT_CHECKOUT_FREE':
      return new AppError(400, 'El plan Free no requiere pago.');
    case 'PRICE_NOT_CONFIGURED':
      return new AppError(503, err.message);
    case 'NO_CUSTOMER':
      return new AppError(
        409,
        'Aún no eres cliente de Stripe — completa un checkout antes de abrir el portal de pago.',
      );
    case 'MISSING_TENANT_METADATA':
    case 'UNKNOWN_PRICE':
      return new AppError(422, err.message);
    default:
      return new AppError(500, err.message);
  }
}

export async function postCheckout(req: Request, res: Response) {
  const stripe = requireProviderOrThrow();
  const body = checkoutSchema.parse(req.body);
  const { userId, tenantId } = req.user!;

  const [user, tenant] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.tenant.findUnique({ where: { id: tenantId } }),
  ]);
  if (!user || !tenant) {
    throw new AppError(404, 'Usuario o tenant no encontrado.');
  }

  const base = appPublicUrl();
  try {
    const out = await startCheckout(
      { prisma, stripe, env: process.env },
      {
        tenantId,
        tenantName: tenant.name,
        userEmail: user.email,
        plan: body.plan,
        interval: body.interval,
        successUrl: `${base}/ajustes?checkout=success`,
        cancelUrl: `${base}/ajustes?checkout=cancel`,
        trialDays: body.trialDays,
      },
    );
    res.json({ url: out.url, sessionId: out.sessionId });
  } catch (err) {
    if (err instanceof BillingError) throw billingErrorToHttp(err);
    throw err;
  }
}

export async function postPortal(req: Request, res: Response) {
  const stripe = requireProviderOrThrow();
  const body = portalSchema.parse(req.body ?? {});
  const { tenantId } = req.user!;

  const base = appPublicUrl();
  try {
    const out = await startPortal(
      { prisma, stripe, env: process.env },
      {
        tenantId,
        returnUrl: body.returnUrl ?? `${base}/ajustes`,
      },
    );
    res.json({ url: out.url });
  } catch (err) {
    if (err instanceof BillingError) throw billingErrorToHttp(err);
    throw err;
  }
}

export async function getBillingMe(req: Request, res: Response) {
  const { tenantId } = req.user!;
  const sub = await prisma.subscription.findUnique({ where: { tenantId } });
  const plan = sub?.plan ?? 'FREE';
  const cfg = PLAN_CONFIG[plan];

  res.json({
    plan,
    status: sub?.status ?? 'ACTIVE',
    interval: sub?.interval ?? 'MONTHLY',
    currentPeriodEnd: sub?.currentPeriodEnd?.toISOString() ?? null,
    cancelAtPeriodEnd: sub?.cancelAtPeriodEnd ?? false,
    trialEndsAt: sub?.trialEndsAt?.toISOString() ?? null,
    hasStripeCustomer: Boolean(sub?.stripeCustomerId),
    features: listFeaturesForPlan(plan),
    limits: {
      invoicesPerMonth: QUANTITATIVE_LIMITS['invoices-per-month'][plan],
      clients: QUANTITATIVE_LIMITS.clients[plan],
      aiQuestionsPerMonth: QUANTITATIVE_LIMITS['ai-questions-per-month'][plan],
      storageMb: QUANTITATIVE_LIMITS['storage-mb'][plan],
      asesorClients: QUANTITATIVE_LIMITS['asesor-clients'][plan],
    },
    pricing: {
      priceCentsMonthly: cfg.priceCentsMonthly,
      priceCentsYearly: cfg.priceCentsYearly,
      anchorCentsMonthly: cfg.anchorCentsMonthly,
    },
  });
}

/// El webhook requiere el cuerpo crudo (Buffer) para validar la firma.
/// El montaje en server.ts utiliza express.raw() solo para esta ruta.
export async function postStripeWebhook(req: Request, res: Response) {
  const stripe = requireProviderOrThrow();
  const sig = req.headers['stripe-signature'];
  if (typeof sig !== 'string') {
    throw new AppError(400, 'Falta header stripe-signature.');
  }
  const rawBody = req.body as Buffer;
  if (!Buffer.isBuffer(rawBody)) {
    throw new AppError(400, 'Webhook body no es Buffer — fallo en montaje express.raw().');
  }
  let event;
  try {
    event = stripe.parseWebhookEvent(rawBody, sig);
  } catch (err) {
    // Firma inválida → respondemos 400 para que Stripe reintente con backoff.
    const msg = err instanceof Error ? err.message : 'firma inválida';
    res.status(400).send(`Webhook signature error: ${msg}`);
    return;
  }
  try {
    const result = await handleWebhookEvent({ prisma, stripe, env: process.env }, event);
    res.json(result);
  } catch (err) {
    if (err instanceof BillingError) {
      // No relanzamos como 5xx — devolvemos 200 con info para que Stripe NO reintente
      // (el evento es irrecuperable: priceId desconocido, etc).
      res.json({ processed: false, reason: err.code, message: err.message });
      return;
    }
    throw err;
  }
}
