// ============================================================================
// requireFeature.ts — middleware de feature gating por plan
// ============================================================================
// Bloquea endpoints que el plan del tenant no incluye. Devuelve 402 Payment
// Required con mensaje humano que indica el plan mínimo necesario.
//
// Uso:
//   router.post('/verifactu/submit', requireAuth, requireFeature('verifactu-real'), handler);
//
// FUENTE DE VERDAD DEL PLAN (en orden de prioridad):
//   1. Fila en tabla `Subscription` (Stripe). Si existe y status no es
//      ACTIVE/TRIALING → la suscripción está suspendida → bloqueamos.
//   2. Fallback legacy: `tenant.settings.subscriptionPlan` (string) — solo
//      para tenants creados antes de que existiera la tabla Subscription.
//   3. Si nada de lo anterior: FREE.
// ============================================================================

import type { Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma.js';
import {
  type BooleanFeature,
  type Plan,
  planHasFeature,
  minPlanFor,
} from '../../../shared/features.js';

export interface ResolvedPlan {
  plan: Plan;
  /// true si está en un estado que da acceso pleno; false → suspendida (PAST_DUE, etc).
  active: boolean;
}

/**
 * Resolución del plan + estado del tenant. Inyectable para tests.
 */
export type PlanResolver = (req: Request) => Promise<ResolvedPlan>;

async function defaultPlanResolver(req: Request): Promise<ResolvedPlan> {
  const tenantId = req.user?.tenantId;
  if (!tenantId) return { plan: 'FREE', active: true };

  const sub = await prisma.subscription.findUnique({ where: { tenantId } });
  if (sub) {
    const plan = sub.plan as Plan;
    const active = sub.status === 'ACTIVE' || sub.status === 'TRIALING' || plan === 'FREE';
    return { plan, active };
  }

  // Fallback legacy: settings.subscriptionPlan
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { settings: true },
  });
  const settings = tenant?.settings as Record<string, unknown> | null;
  const raw = settings && typeof settings === 'object' ? settings.subscriptionPlan : undefined;
  if (raw === 'ESSENTIAL' || raw === 'PRO' || raw === 'MAX') {
    return { plan: raw, active: true };
  }
  return { plan: 'FREE', active: true };
}

export function requireFeature(
  feature: BooleanFeature,
  options: { planResolver?: PlanResolver } = {},
) {
  const resolver = options.planResolver ?? defaultPlanResolver;
  return async function requireFeatureMiddleware(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { plan, active } = await resolver(req);

    if (!active) {
      res.status(402).json({
        error: {
          message:
            'Tu suscripción está pausada o vencida. Actualiza el método de pago para recuperar el acceso.',
          code: 'SUBSCRIPTION_INACTIVE',
          meta: { currentPlan: plan },
        },
      });
      return;
    }

    if (planHasFeature(plan, feature)) {
      next();
      return;
    }
    const required = minPlanFor(feature);
    res.status(402).json({
      error: {
        message: `Esta función está incluida desde el plan ${required}. Tu plan actual es ${plan}. Visita /pricing para ver las diferencias.`,
        code: 'PLAN_UPGRADE_REQUIRED',
        meta: {
          currentPlan: plan,
          requiredPlan: required,
          feature,
        },
      },
    });
  };
}
