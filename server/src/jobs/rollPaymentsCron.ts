// ============================================================================
// rollPaymentsCron.ts — Cron diario: cobros automáticos + análisis IA nocturno
// ============================================================================
// Se ejecuta a las 03:00 hora del servidor cada día. Dos fases:
//
// Fase 1 — Roll de cobros: itera todos los tenants y genera los cobros
//   periódicos de contratos activos. Idempotente por @@unique([contractId, periodStart]).
//
// Fase 2 — Análisis IA: para cada tenant con API key Gemini configurada,
//   genera un resumen del día (insights, alertas fiscales, score de salud).
//   Los insights se loguean y están disponibles vía GET /api/v1/assistant/insights.
//   Si la IA falla, el cron NO explota — degradación graciosa.
//
// Disabled en NODE_ENV=test para no contaminar los runs de tests.
// ============================================================================

import cron from 'node-cron';
import prisma from '../lib/prisma.js';
import { runRollForTenant } from '../controllers/payment.controller.js';
import { generateNightlyInsights } from '../services/llm/aiNightlyInsights.js';
import { isConfigured } from '../services/llm/provider.js';

const CRON_EXPRESSION = '0 3 * * *'; // todos los días a las 03:00

export function startRollPaymentsCron(): void {
  if (process.env.NODE_ENV === 'test') return;

  cron.schedule(
    CRON_EXPRESSION,
    async () => {
      const startedAt = new Date();
      console.log(`[cron:rollPayments] iniciado @ ${startedAt.toISOString()}`);

      let okCount = 0;
      let errCount = 0;
      let totalCreated = 0;
      let totalBackfilled = 0;

      let tenants: { id: string; slug: string }[] = [];

      // ── Fase 1: roll de cobros ──────────────────────────────────────────
      try {
        tenants = await prisma.tenant.findMany({ select: { id: true, slug: true } });

        for (const t of tenants) {
          try {
            const result = await runRollForTenant(t.id);
            totalCreated += result.created;
            totalBackfilled += result.backfilledPeriods;
            okCount++;
            if (result.created > 0) {
              console.log(
                `[cron:rollPayments] tenant=${t.slug} created=${result.created} skipped=${result.skipped} backfilled=${result.backfilledPeriods}`,
              );
            }
          } catch (err) {
            errCount++;
            console.error(`[cron:rollPayments] tenant=${t.slug} ERROR`, err);
          }
        }
      } catch (err) {
        console.error('[cron:rollPayments] fallo al listar tenants', err);
      }

      const rollTookMs = Date.now() - startedAt.getTime();
      console.log(
        `[cron:rollPayments] fase1:fin · tenantsOK=${okCount} err=${errCount} pagosCreados=${totalCreated} backfilled=${totalBackfilled} took=${rollTookMs}ms`,
      );

      // ── Fase 2: análisis IA nocturno ────────────────────────────────────
      if (!isConfigured()) {
        console.log('[cron:ai] sin API key Gemini — análisis nocturno omitido');
        return;
      }

      const aiStartedAt = Date.now();
      let aiOk = 0;
      let aiErr = 0;

      for (const t of tenants) {
        try {
          const insights = await generateNightlyInsights(t.id);
          if (insights.error) {
            console.warn(`[cron:ai] tenant=${t.slug} insight_error=${insights.error}`);
            aiErr++;
          } else {
            console.log(
              `[cron:ai] tenant=${t.slug} score=${insights.score} insights=${insights.insights.length} headline="${insights.headline}"`,
            );
            aiOk++;
          }
        } catch (err) {
          aiErr++;
          console.error(`[cron:ai] tenant=${t.slug} ERROR`, err);
        }
      }

      const aiTookMs = Date.now() - aiStartedAt;
      console.log(`[cron:ai] fase2:fin · ok=${aiOk} err=${aiErr} took=${aiTookMs}ms`);
    },
    { timezone: 'Europe/Madrid' },
  );

  console.log(`[cron:rollPayments] programado: "${CRON_EXPRESSION}" (Europe/Madrid)`);
}
