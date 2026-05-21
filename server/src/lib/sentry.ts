// ============================================================================
// sentry.ts — Inicialización opcional de Sentry para observabilidad
// ============================================================================
// V1.7 del roadmap maestro. Marcus: "sin esto, errores en producción ciegos".
//
// Free tier de Sentry: 5.000 events/mes. Para Gainora en early-stage es de
// sobra. Si se llena, migramos a Logflare/BetterStack o subimos plan.
//
// Activación: SENTRY_DSN en env. Si no existe, no se inicializa. Los errores
// siguen el flujo normal por errorHandler.
// ============================================================================

import * as Sentry from '@sentry/node';

export function initSentry(): boolean {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return false;

  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV ?? 'development',
    // Sample 10% de transacciones (suficiente para detectar latencia anormal).
    tracesSampleRate: 0.1,
    // No reportar errores en desarrollo a menos que se fuerce.
    enabled: process.env.NODE_ENV === 'production' || process.env.SENTRY_FORCE_ENABLE === '1',
  });

  return true;
}

/** Wrap genérico para enviar excepción a Sentry SI está inicializado. */
export function captureException(error: unknown, context?: Record<string, unknown>) {
  if (!process.env.SENTRY_DSN) return;
  Sentry.captureException(error, { extra: context });
}
