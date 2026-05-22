// ============================================================================
// tenantSettings.ts — Merge de tenant.settings (Json)
// ============================================================================
// El campo `settings` del Tenant es un Json libre que crece con cada nuevo
// rincón configurable del producto (billing, taxOverrides, onboardingDoneAt,
// featureFlags futuras, etc). El merge tiene que ser profundo donde la
// estructura es anidada (taxOverrides.model130[year][q]) y poco profundo
// donde es plano (billing.*).
//
// Razones para extraerlo del controller:
//   - testeable sin Prisma (función pura),
//   - reusable cuando otras rutas necesiten persistir flags en settings,
//   - cumple "Apple": un nombre que dice la verdad sobre lo que hace.
// ============================================================================

export interface SettingsUpdate {
  billing?: Record<string, unknown>;
  taxOverrides?: {
    model130?: Record<string, Record<string, number>>;
    [key: string]: unknown;
  };
  /** ISO string para registrar finalización del wizard, null para resetear. */
  onboardingDoneAt?: string | null;
}

export type TenantSettings = Record<string, unknown>;

/**
 * Aplica updates encima de las settings actuales devolviendo un objeto nuevo.
 * Las claves no incluidas en updates se conservan tal cual.
 *
 * Reglas:
 *   - billing: merge poco profundo (1 nivel).
 *   - taxOverrides.model130: merge profundo (3 niveles: año → trimestre → valor).
 *   - onboardingDoneAt: set/delete según null vs string.
 *   - cualquier otro campo en updates se ignora (compatibilidad explícita).
 */
export function mergeTenantSettings(
  current: TenantSettings | null | undefined,
  updates: SettingsUpdate,
): TenantSettings {
  const next: TenantSettings = { ...(current ?? {}) };

  if (updates.billing !== undefined) {
    const prevBilling = (next.billing as Record<string, unknown>) ?? {};
    next.billing = { ...prevBilling, ...updates.billing };
  }

  if (updates.taxOverrides !== undefined) {
    const prev = (next.taxOverrides as Record<string, unknown>) ?? {};
    const merged: Record<string, unknown> = { ...prev };
    if (updates.taxOverrides.model130) {
      const prev130 = (prev.model130 as Record<string, Record<string, number>>) ?? {};
      const next130: Record<string, Record<string, number>> = { ...prev130 };
      for (const [year, qs] of Object.entries(updates.taxOverrides.model130)) {
        next130[year] = { ...(prev130[year] ?? {}), ...qs };
      }
      merged.model130 = next130;
    }
    next.taxOverrides = merged;
  }

  if (updates.onboardingDoneAt !== undefined) {
    if (updates.onboardingDoneAt === null) {
      delete next.onboardingDoneAt;
    } else {
      next.onboardingDoneAt = updates.onboardingDoneAt;
    }
  }

  return next;
}
