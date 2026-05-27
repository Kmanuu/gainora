// ============================================================================
// aiClientAnalysis.ts — Análisis IA por cliente (revenue, riesgo, ciclo)
// ============================================================================
// Para cada cliente genera un análisis basado en su historial real:
//   · Tendencia de ingresos trimestre a trimestre
//   · Comportamiento de pago (días medios, incidencias)
//   · Riesgo 347 (umbral anual)
//   · Potencial de upsell
//   · Alerta de inactividad
//
// El resultado enriquece la ficha de cliente con inteligencia real, no solo
// estadísticas crudas. Adriana ve "este cliente paga tarde pero mucho" en
// lugar de un número.
// ============================================================================

import prisma from '../../lib/prisma.js';
import { complete } from './provider.js';

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export interface ClientAiAnalysis {
  clientId: string;
  clientName: string;
  revenueThisYear: number;
  revenueLastYear: number;
  revenueTrend: 'growing' | 'stable' | 'declining' | 'new';
  avgDaysToPayment: number | null;
  paymentRisk: 'low' | 'medium' | 'high';
  threshold347Status: 'safe' | 'approaching' | 'exceeded';
  threshold347Amount: number;
  lastInvoiceDate: Date | null;
  daysSinceLastInvoice: number | null;
  inactivityRisk: boolean;
  aiSummary: string;
  aiRecommendation: string;
  isMock: boolean;
  generatedAt: Date;
}

// ---------------------------------------------------------------------------
// Función principal
// ---------------------------------------------------------------------------

export async function analyzeClient(
  tenantId: string,
  clientId: string,
): Promise<ClientAiAnalysis | null> {
  const now = new Date();
  const thisYear = now.getFullYear();
  const lastYear = thisYear - 1;

  try {
    const [client, invoicesThisYear, invoicesLastYear, paidInvoices] = await Promise.all([
      prisma.client.findUnique({
        where: { id: clientId, tenantId },
        select: { id: true, name: true, taxRegime: true },
      }),

      prisma.invoice.findMany({
        where: {
          tenantId,
          clientId,
          status: { in: ['ISSUED', 'PAID'] },
          issueDate: { gte: new Date(thisYear, 0, 1) },
        },
        select: {
          id: true,
          totalGross: true,
          issueDate: true,
          status: true,
        },
        orderBy: { issueDate: 'desc' },
      }),

      prisma.invoice.aggregate({
        where: {
          tenantId,
          clientId,
          status: { in: ['ISSUED', 'PAID'] },
          issueDate: {
            gte: new Date(lastYear, 0, 1),
            lt: new Date(thisYear, 0, 1),
          },
        },
        _sum: { totalGross: true },
      }),

      // Payment behavior: issued date vs payment.paidAt via Invoice→Payment relation
      prisma.invoice.findMany({
        where: { tenantId, clientId, status: 'PAID', paymentId: { not: null } },
        select: {
          issueDate: true,
          payment: { select: { paidAt: true } },
        },
        take: 20,
        orderBy: { issueDate: 'desc' },
      }),
    ]);

    if (!client) return null;

    const revenueThisYear = invoicesThisYear.reduce((s, i) => s + Number(i.totalGross), 0);
    const revenueLastYear = Number(invoicesLastYear._sum.totalGross ?? 0);

    // Tendencia
    let revenueTrend: ClientAiAnalysis['revenueTrend'] = 'new';
    if (revenueLastYear > 0) {
      const diff = revenueThisYear - revenueLastYear;
      const pct = diff / revenueLastYear;
      revenueTrend = pct > 0.1 ? 'growing' : pct < -0.1 ? 'declining' : 'stable';
    } else if (revenueThisYear > 0) {
      revenueTrend = 'new';
    }

    // Días medios de pago (desde fecha de factura hasta pago)
    const paidWithDates = paidInvoices.filter((i) => i.payment?.paidAt);
    const avgDaysToPayment =
      paidWithDates.length > 0
        ? Math.round(
            paidWithDates.reduce(
              (s, i) =>
                s + Math.floor((i.payment!.paidAt!.getTime() - i.issueDate.getTime()) / 86400000),
              0,
            ) / paidWithDates.length,
          )
        : null;

    // Riesgo de pago
    let paymentRisk: ClientAiAnalysis['paymentRisk'] = 'low';
    if (avgDaysToPayment !== null) {
      if (avgDaysToPayment > 60) paymentRisk = 'high';
      else if (avgDaysToPayment > 30) paymentRisk = 'medium';
    }

    // 347 threshold
    const threshold347Amount = revenueThisYear;
    const threshold347Status: ClientAiAnalysis['threshold347Status'] =
      threshold347Amount > 3005.06
        ? 'exceeded'
        : threshold347Amount > 2253.8
          ? 'approaching'
          : 'safe';

    // Última factura
    const lastInvoice = invoicesThisYear[0] ?? null;
    const lastInvoiceDate = lastInvoice?.issueDate ?? null;
    const daysSinceLastInvoice = lastInvoiceDate
      ? Math.floor((now.getTime() - lastInvoiceDate.getTime()) / 86400000)
      : null;
    const inactivityRisk = daysSinceLastInvoice !== null && daysSinceLastInvoice > 60;

    // Summary y recomendación — IA o estática
    let aiSummary: string;
    let aiRecommendation: string;
    let isMock = false;

    try {
      const ctx = buildClientAnalysisPrompt(client.name, {
        revenueThisYear,
        revenueLastYear,
        revenueTrend,
        avgDaysToPayment,
        paymentRisk,
        threshold347Status,
        threshold347Amount,
        daysSinceLastInvoice,
        inactivityRisk,
        invoiceCount: invoicesThisYear.length,
      });

      const result = await complete({
        systemPrompt: CLIENT_ANALYSIS_SYSTEM,
        messages: [{ role: 'user', content: ctx }],
        temperature: 0.2,
        maxOutputTokens: 200,
      });

      isMock = result.isMock;

      if (result.isMock) {
        const staticResult = buildStaticClientSummary(client.name, {
          revenueThisYear,
          revenueTrend,
          paymentRisk,
          threshold347Status,
          daysSinceLastInvoice,
          inactivityRisk,
        });
        aiSummary = staticResult.summary;
        aiRecommendation = staticResult.recommendation;
      } else {
        const parsed = extractJson<{ summary: string; recommendation: string }>(result.text);
        aiSummary =
          parsed?.summary ??
          buildStaticClientSummary(client.name, {
            revenueThisYear,
            revenueTrend,
            paymentRisk,
            threshold347Status,
            daysSinceLastInvoice,
            inactivityRisk,
          }).summary;
        aiRecommendation = parsed?.recommendation ?? '';
      }
    } catch {
      const staticResult = buildStaticClientSummary(client.name, {
        revenueThisYear,
        revenueTrend,
        paymentRisk,
        threshold347Status,
        daysSinceLastInvoice,
        inactivityRisk,
      });
      aiSummary = staticResult.summary;
      aiRecommendation = staticResult.recommendation;
    }

    return {
      clientId,
      clientName: client.name,
      revenueThisYear,
      revenueLastYear,
      revenueTrend,
      avgDaysToPayment,
      paymentRisk,
      threshold347Status,
      threshold347Amount,
      lastInvoiceDate,
      daysSinceLastInvoice,
      inactivityRisk,
      aiSummary,
      aiRecommendation,
      isMock,
      generatedAt: now,
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Análisis estático cuando no hay IA
// ---------------------------------------------------------------------------

function buildStaticClientSummary(
  name: string,
  data: {
    revenueThisYear: number;
    revenueTrend: ClientAiAnalysis['revenueTrend'];
    paymentRisk: ClientAiAnalysis['paymentRisk'];
    threshold347Status: ClientAiAnalysis['threshold347Status'];
    daysSinceLastInvoice: number | null;
    inactivityRisk: boolean;
  },
): { summary: string; recommendation: string } {
  const parts: string[] = [];

  const trendLabel =
    data.revenueTrend === 'growing'
      ? 'crecimiento respecto al año anterior'
      : data.revenueTrend === 'declining'
        ? 'descenso respecto al año anterior'
        : data.revenueTrend === 'new'
          ? 'cliente nuevo este año'
          : 'ingresos estables';

  parts.push(`${name} ha generado ${fmtCur(data.revenueThisYear)} este año — ${trendLabel}.`);

  if (data.paymentRisk === 'high') {
    parts.push('Paga con retraso (más de 60 días de media).');
  } else if (data.paymentRisk === 'medium') {
    parts.push('Paga en 30-60 días — algo por encima del estándar.');
  }

  if (data.threshold347Status === 'exceeded') {
    parts.push('Supera el umbral del Modelo 347 — se declarará en febrero.');
  } else if (data.threshold347Status === 'approaching') {
    parts.push('Próximo al umbral del 347 (3.005,06 €).');
  }

  if (data.inactivityRisk) {
    parts.push(`Sin factura en ${data.daysSinceLastInvoice} días — puede estar en riesgo.`);
  }

  const summary = parts.join(' ');

  const rec = data.inactivityRisk
    ? `Contacta con ${name} — lleva ${data.daysSinceLastInvoice} días sin actividad.`
    : data.paymentRisk === 'high'
      ? `Considera cobro anticipado o señal para nuevas facturas a ${name}.`
      : data.threshold347Status === 'approaching'
        ? `Revisa el Modelo 347 antes de fin de año para incluir a ${name}.`
        : 'Sin acciones urgentes — cliente en buen estado.';

  return { summary, recommendation: rec };
}

// ---------------------------------------------------------------------------
// Prompts
// ---------------------------------------------------------------------------

const CLIENT_ANALYSIS_SYSTEM = `
Eres GainoraAI en modo análisis de cliente. Recibes datos financieros reales de un cliente y generas un análisis conciso.

Devuelve SOLO este JSON:
{"summary": "2 frases máx sobre el perfil del cliente", "recommendation": "1 acción concreta y específica"}

Sin texto extra. En español. Usa datos reales — nunca inventes cifras.
`.trim();

function buildClientAnalysisPrompt(name: string, data: Record<string, unknown>): string {
  return `Analiza a este cliente: ${name}\n${JSON.stringify(data, null, 2)}`;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function fmtCur(n: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(n);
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
