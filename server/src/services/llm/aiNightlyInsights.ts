// ============================================================================
// aiNightlyInsights.ts — Análisis nocturno IA por tenant (cron 03:00)
// ============================================================================
// Se llama desde rollPaymentsCron.ts una vez por tenant. Lee los datos del día
// y genera un JSON de insights que el usuario verá al abrir el dashboard.
//
// Degradación graciosa: si la IA falla, devuelve un insight genérico sin
// lanzar error (el cron no debe explotar por esto).
// ============================================================================

import prisma from '../../lib/prisma.js';
import { complete } from './provider.js';
import { buildNightlyInsightsSystem } from './promptBuilder.js';
import { getFiscalDeadlines } from '../fiscalCalendar.js';

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export type InsightType = 'fiscal' | 'cashflow' | 'clients' | 'invoices' | 'opportunity';
export type InsightPriority = 'high' | 'medium' | 'low';
export type FiscalAlertUrgency = 'critical' | 'warning' | 'info';

export interface NightlyInsight {
  type: InsightType;
  priority: InsightPriority;
  title: string;
  body: string;
  action: string | null;
}

export interface FiscalAlert {
  model: '303' | '130' | '347' | '349' | '100';
  daysUntilDeadline: number;
  estimatedAmount: number | null;
  urgency: FiscalAlertUrgency;
}

export interface NightlyInsightsResult {
  tenantId: string;
  tenantName: string;
  generatedAt: Date;
  headline: string;
  score: number;
  insights: NightlyInsight[];
  fiscalAlert: FiscalAlert | null;
  tomorrowPriority: string;
  isMock: boolean;
  error?: string;
}

// ---------------------------------------------------------------------------
// Función principal
// ---------------------------------------------------------------------------

export async function generateNightlyInsights(tenantId: string): Promise<NightlyInsightsResult> {
  const now = new Date();

  try {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true, plan: true, taxCriterion: true },
    });

    if (!tenant) {
      return fallbackResult(tenantId, 'unknown', now, 'Tenant no encontrado');
    }

    // Datos del día
    const [
      pendingPayments,
      overduePayments,
      draftInvoices,
      issuedInvoices,
      clientCount,
      recentVarCosts,
    ] = await Promise.all([
      prisma.payment.aggregate({
        where: { tenantId, status: { in: ['PENDING', 'PARTIAL'] } },
        _count: true,
        _sum: { amountDue: true },
      }),

      prisma.payment.count({
        where: {
          tenantId,
          status: { in: ['PENDING', 'PARTIAL'] },
          periodEnd: { lt: now },
        },
      }),

      prisma.invoice.count({
        where: { tenantId, status: 'DRAFT' },
      }),

      prisma.invoice.aggregate({
        where: { tenantId, status: 'ISSUED' },
        _count: true,
        _sum: { totalGross: true },
      }),

      prisma.client.count({ where: { tenantId, isDemo: false } }),

      prisma.variableCost.aggregate({
        where: {
          tenantId,
          date: { gte: new Date(now.getFullYear(), now.getMonth(), 1) },
        },
        _sum: { amount: true },
        _count: true,
      }),
    ]);

    // Plazos fiscales próximos
    const deadlines = getFiscalDeadlines(now.getFullYear());
    const upcomingDeadline = deadlines
      .filter((d) => {
        const diff = d.date.getTime() - now.getTime();
        return diff > 0 && diff < 15 * 24 * 60 * 60 * 1000;
      })
      .sort((a, b) => a.date.getTime() - b.date.getTime())[0];

    const pendingAmount = Number(pendingPayments._sum?.amountDue ?? 0);
    const issuedAmount = Number(issuedInvoices._sum?.totalGross ?? 0);
    const varCostsThisMonth = Number(recentVarCosts._sum?.amount ?? 0);

    // Construir contexto para la IA
    const context = {
      tenant: { name: tenant.name, plan: tenant.plan, taxCriterion: tenant.taxCriterion },
      date: now.toISOString().split('T')[0],
      payments: {
        pending: pendingPayments._count ?? 0,
        pendingAmount,
        overdue: overduePayments,
      },
      invoices: {
        draft: draftInvoices,
        issuedUnpaid: issuedInvoices._count ?? 0,
        issuedUnpaidAmount: issuedAmount,
      },
      clients: { total: clientCount },
      costs: { variableThisMonth: varCostsThisMonth, count: recentVarCosts._count ?? 0 },
      upcomingFiscalDeadline: upcomingDeadline
        ? {
            label: upcomingDeadline.label,
            daysUntil: Math.ceil(
              (upcomingDeadline.date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
            ),
            date: upcomingDeadline.date.toISOString().split('T')[0],
          }
        : null,
    };

    const systemPrompt = buildNightlyInsightsSystem();
    const userMessage = `Analiza estos datos del negocio al cierre del día:\n\n${JSON.stringify(context, null, 2)}`;

    const result = await complete({
      systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
      temperature: 0.3,
      maxOutputTokens: 800,
    });

    if (result.isMock) {
      return buildMockInsights(tenantId, tenant.name, now, context);
    }

    const parsed = extractJson<{
      headline: string;
      score: number;
      insights: NightlyInsight[];
      fiscalAlert: FiscalAlert | null;
      tomorrowPriority: string;
    }>(result.text);

    if (!parsed) {
      return fallbackResult(tenantId, tenant.name, now, 'Respuesta IA no parseable');
    }

    // Construir fiscalAlert desde los datos reales si la IA no lo incluye
    let fiscalAlert = parsed.fiscalAlert ?? null;
    if (!fiscalAlert && upcomingDeadline) {
      const days = Math.ceil(
        (upcomingDeadline.date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
      );
      const modelKey = upcomingDeadline.model.replace('MOD_', '') as FiscalAlert['model'];
      if (['303', '130', '347', '349', '100'].includes(modelKey)) {
        fiscalAlert = {
          model: modelKey,
          daysUntilDeadline: days,
          estimatedAmount: null,
          urgency: days <= 3 ? 'critical' : days <= 7 ? 'warning' : 'info',
        };
      }
    }

    // Sanity-check the AI score against computed data (max ±25 drift)
    const dataScore = computeBaseScore({
      payments: { overdue: overduePayments, pending: pendingPayments._count ?? 0, pendingAmount },
      invoices: { draft: draftInvoices, issuedUnpaid: issuedInvoices._count ?? 0 },
      clients: { total: clientCount },
      upcomingFiscalDeadline: upcomingDeadline
        ? {
            label: upcomingDeadline.label,
            daysUntil: Math.ceil((upcomingDeadline.date.getTime() - now.getTime()) / 86400000),
            date: upcomingDeadline.date.toISOString().split('T')[0],
          }
        : null,
    });
    const aiScore = Math.max(0, Math.min(100, parsed.score ?? dataScore));
    const finalScore = Math.max(dataScore - 25, Math.min(dataScore + 25, aiScore));

    return {
      tenantId,
      tenantName: tenant.name,
      generatedAt: now,
      headline: parsed.headline ?? 'Resumen del día',
      score: finalScore,
      insights: (parsed.insights ?? []).slice(0, 4),
      fiscalAlert,
      tomorrowPriority: parsed.tomorrowPriority ?? 'Revisa el dashboard.',
      isMock: false,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error desconocido';
    return fallbackResult(tenantId, 'unknown', now, msg);
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

interface BusinessContext {
  payments: { overdue: number; pending: number; pendingAmount: number };
  invoices: { draft: number; issuedUnpaid: number };
  clients: { total: number };
  upcomingFiscalDeadline: { label: string; daysUntil: number; date: string } | null;
}

/**
 * Score 0–100 derivado de los datos reales, sin llamar a la IA.
 * Se usa en mock mode y como anchor de sanidad para el score de la IA.
 *  100 = todo impecable
 *  -10 por cada cobro vencido (máx -30)
 *  -5 por cada borrador acumulado (máx -20)
 *  -15 si hay un plazo fiscal en < 5 días sin estar listo
 *  -5 si hay un plazo en < 15 días
 *  -10 si hay >3 facturas emitidas sin cobrar
 *  Base: 85 (no puntuamos perfección, solo penalizamos problemas)
 */
function computeBaseScore(ctx: BusinessContext): number {
  let score = 85;

  // Cobros vencidos
  score -= Math.min(3, ctx.payments.overdue) * 10;

  // Borradores acumulados
  score -= Math.min(4, ctx.invoices.draft) * 5;

  // Plazos fiscales inminentes
  if (ctx.upcomingFiscalDeadline) {
    if (ctx.upcomingFiscalDeadline.daysUntil <= 5) score -= 15;
    else if (ctx.upcomingFiscalDeadline.daysUntil <= 15) score -= 5;
  }

  // Muchas facturas emitidas sin cobrar
  if (ctx.invoices.issuedUnpaid > 3) score -= 10;

  return Math.max(10, Math.min(100, score));
}

function buildMockInsights(
  tenantId: string,
  tenantName: string,
  now: Date,
  ctx: Record<string, unknown>,
): NightlyInsightsResult {
  const payments = ctx['payments'] as
    | { overdue: number; pending: number; pendingAmount: number }
    | undefined;
  const invoices = ctx['invoices'] as { draft: number; issuedUnpaid: number } | undefined;
  const upcomingFiscalDeadline = ctx[
    'upcomingFiscalDeadline'
  ] as BusinessContext['upcomingFiscalDeadline'];

  const bctx: BusinessContext = {
    payments: {
      overdue: payments?.overdue ?? 0,
      pending: payments?.pending ?? 0,
      pendingAmount: payments?.pendingAmount ?? 0,
    },
    invoices: {
      draft: invoices?.draft ?? 0,
      issuedUnpaid: invoices?.issuedUnpaid ?? 0,
    },
    clients: { total: (ctx['clients'] as { total?: number })?.total ?? 0 },
    upcomingFiscalDeadline: upcomingFiscalDeadline ?? null,
  };

  const score = computeBaseScore(bctx);
  const insights: NightlyInsight[] = [];

  if (bctx.payments.overdue > 0) {
    insights.push({
      type: 'cashflow',
      priority: 'high',
      title: `${bctx.payments.overdue} cobro(s) vencido(s)`,
      body: 'Hay cobros pendientes cuyo plazo ya ha pasado. Reclamarlos ahora mejora tu cashflow.',
      action: 'Ir a `/cobros` y marcar como recordado',
    });
  }

  if (upcomingFiscalDeadline && upcomingFiscalDeadline.daysUntil <= 10) {
    insights.push({
      type: 'fiscal',
      priority: upcomingFiscalDeadline.daysUntil <= 5 ? 'high' : 'medium',
      title: `${upcomingFiscalDeadline.label} en ${upcomingFiscalDeadline.daysUntil} día(s)`,
      body: `El plazo de presentación vence el ${upcomingFiscalDeadline.date}. Asegúrate de tener todos los datos listos.`,
      action: null,
    });
  }

  if (bctx.invoices.draft > 0) {
    insights.push({
      type: 'invoices',
      priority: bctx.invoices.draft >= 5 ? 'high' : 'medium',
      title: `${bctx.invoices.draft} factura(s) en borrador`,
      body: 'Tienes facturas sin emitir. Emitirlas permite cobrarlas y que computen en el trimestre.',
      action: 'Ir a `/facturas` y emitir los borradores',
    });
  }

  if (insights.length === 0) {
    insights.push({
      type: 'opportunity',
      priority: 'low',
      title: 'Todo en orden',
      body: 'No hay alertas activas. Buen trabajo manteniendo al día la facturación.',
      action: null,
    });
  }

  const headline =
    score >= 80
      ? 'Tu negocio está en buen estado'
      : score >= 60
        ? 'Hay algunos puntos que mejorar'
        : 'Atención — tienes alertas urgentes';

  return {
    tenantId,
    tenantName,
    generatedAt: now,
    headline,
    score,
    insights: insights.slice(0, 4),
    fiscalAlert: null,
    tomorrowPriority:
      bctx.payments.overdue > 0
        ? 'Reclamar los cobros vencidos — ve a `/cobros`.'
        : 'Revisa el dashboard para ver el estado de tus cobros.',
    isMock: true,
  };
}

function fallbackResult(
  tenantId: string,
  tenantName: string,
  now: Date,
  error: string,
): NightlyInsightsResult {
  return {
    tenantId,
    tenantName,
    generatedAt: now,
    headline: 'Análisis no disponible',
    score: 70,
    insights: [
      {
        type: 'opportunity',
        priority: 'low',
        title: 'Gainora está contigo',
        body: 'El análisis nocturno no pudo completarse, pero todos tus datos están seguros.',
        action: null,
      },
    ],
    fiscalAlert: null,
    tomorrowPriority: 'Revisa el dashboard para ver el estado de tu negocio.',
    isMock: false,
    error,
  };
}

function extractJson<T>(text: string): T | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]) as T;
  } catch {
    return null;
  }
}
