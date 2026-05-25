// ============================================================================
// requireFeature.ts — middleware de feature gating por plan
// ============================================================================
// PLAN_MARATON ola 7.3 — bloquea endpoints que el plan del tenant no
// incluye. Devuelve 402 Payment Required con mensaje humano que indica
// el plan mínimo necesario.
//
// Uso:
//   router.post('/verifactu/submit', requireAuth, requireFeature('verifactu-real'), handler);
//
// El plan del tenant se lee de `tenant.settings.subscriptionPlan`
// (default FREE si no existe). En el futuro, cuando exista la tabla
// Subscription, sustituir esa lectura por una query a Prisma.
// ============================================================================

import type { Request, Response, NextFunction } from 'express';
import {
  type BooleanFeature,
  type Plan,
  planHasFeature,
  minPlanFor,
} from '../../../shared/features.js';

/**
 * Resolución de plan: lee de `req.user.tenant.settings.subscriptionPlan`.
 * Inyectable para tests.
 */
export type PlanResolver = (req: Request) => Plan;

function defaultPlanResolver(req: Request): Plan {
  const user = (req as { user?: { tenant?: { settings?: Record<string, unknown> } } }).user;
  const settings = user?.tenant?.settings;
  const raw = settings && typeof settings === 'object' ? settings.subscriptionPlan : undefined;
  if (raw === 'ESSENTIAL' || raw === 'PRO' || raw === 'MAX') return raw;
  return 'FREE';
}

export function requireFeature(
  feature: BooleanFeature,
  options: { planResolver?: PlanResolver } = {},
) {
  const resolver = options.planResolver ?? defaultPlanResolver;
  return function requireFeatureMiddleware(req: Request, res: Response, next: NextFunction): void {
    const plan = resolver(req);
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
