// ============================================================================
// useFlag.ts — Hook para preguntar si el plan del tenant incluye una feature
// ============================================================================
// PLAN_MARATON ola 7.5 — sin tocar UI. Solo el hook que mañana usará
// quien diseñe el componente correspondiente. Lee el plan de
// `tenant.settings.subscriptionPlan` cargado en AuthContext.
//
// Uso ejemplo:
//   const verifactuEnabled = useFlag('verifactu-real');
//   if (!verifactuEnabled) return <UpgradePrompt feature="verifactu-real" />;
// ============================================================================

import { useAuth } from '@/context/AuthContext';
import {
  planHasFeature,
  planLimitFor,
  type BooleanFeature,
  type Plan,
  type QuantitativeFeature,
} from '../../../shared/features';

function resolvePlan(rawSettings: unknown): Plan {
  if (rawSettings && typeof rawSettings === 'object') {
    const raw = (rawSettings as { subscriptionPlan?: unknown }).subscriptionPlan;
    if (raw === 'ESSENTIAL' || raw === 'PRO' || raw === 'MAX') return raw;
  }
  return 'FREE';
}

/**
 * Devuelve true si el plan actual del tenant incluye la feature.
 */
export function useFlag(feature: BooleanFeature): boolean {
  const { user } = useAuth() as { user?: { tenant?: { settings?: unknown } } };
  const plan = resolvePlan(user?.tenant?.settings);
  return planHasFeature(plan, feature);
}

/**
 * Devuelve el plan actual del tenant.
 */
export function useCurrentPlan(): Plan {
  const { user } = useAuth() as { user?: { tenant?: { settings?: unknown } } };
  return resolvePlan(user?.tenant?.settings);
}

/**
 * Devuelve el límite cuantitativo del plan para una feature.
 * No comprueba uso actual — solo el techo.
 */
export function useLimit(feature: QuantitativeFeature): number {
  return planLimitFor(useCurrentPlan(), feature);
}
