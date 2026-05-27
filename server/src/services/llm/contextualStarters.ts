// ============================================================================
// contextualStarters.ts — Sugerencias contextuales para GainoraAI
// ============================================================================
// Genera 4 preguntas de inicio personalizadas basadas en el estado real del
// tenant: cobros vencidos, plazos fiscales inminentes, borradores acumulados,
// MRR. Cuanto más parecida sea la pregunta a la situación real del autónomo,
// más probable es que la use y descubra el valor de la IA.
// ============================================================================

import type { TenantAiContext } from './promptBuilder.js';

export interface ContextualStarter {
  text: string;
  /** Categoría para iconografía en el cliente */
  category: 'fiscal' | 'cashflow' | 'invoices' | 'clients' | 'general';
  /** Urgencia relativa — el cliente puede ordenar por ella */
  urgent: boolean;
}

// Starters por defecto cuando no hay contexto
const DEFAULT_STARTERS: ContextualStarter[] = [
  {
    text: '¿Qué pagaré en el Modelo 303 este trimestre?',
    category: 'fiscal',
    urgent: false,
  },
  {
    text: '¿Tengo cobros vencidos pendientes?',
    category: 'cashflow',
    urgent: false,
  },
  {
    text: 'Explícame la diferencia entre devengo y caja para el IVA',
    category: 'fiscal',
    urgent: false,
  },
  {
    text: '¿Cuándo vence mi próxima obligación fiscal?',
    category: 'fiscal',
    urgent: false,
  },
];

/**
 * Genera hasta 4 starters contextuales ordenados por urgencia/relevancia.
 * Nunca lanza — devuelve los starters por defecto ante cualquier error.
 */
export function buildContextualStarters(ctx: TenantAiContext): ContextualStarter[] {
  try {
    const candidates: Array<ContextualStarter & { score: number }> = [];

    // ---- Cobros vencidos ------------------------------------------------
    if (ctx.overduePaymentsCount && ctx.overduePaymentsCount > 0) {
      const n = ctx.overduePaymentsCount;
      candidates.push({
        text:
          n === 1
            ? 'Tengo 1 cobro vencido sin pagar — ¿cómo afecta a mi IVA y qué debo hacer?'
            : `Tengo ${n} cobros vencidos sin pagar — ¿qué impacto fiscal tienen?`,
        category: 'cashflow',
        urgent: true,
        score: 100,
      });
    }

    // ---- Plazos fiscales inminentes (≤ 10 días) -------------------------
    if (ctx.fiscalCalendarUpcoming && ctx.fiscalCalendarUpcoming.length > 0) {
      const first = ctx.fiscalCalendarUpcoming[0];
      const match = first?.match(/(\d+) día/);
      const days = match ? parseInt(match[1]) : 99;
      const modelMatch = first?.match(/Modelo (\d+)/i) ?? first?.match(/M(\d+)/i);
      const modelNum = modelMatch ? modelMatch[1] : null;

      if (days <= 10) {
        const question = modelNum
          ? `El Modelo ${modelNum} vence en ${days} días — ¿qué datos necesito tener listos?`
          : `Tengo una obligación fiscal en ${days} días — ¿qué debo preparar ya?`;
        candidates.push({
          text: question,
          category: 'fiscal',
          urgent: true,
          score: 90 + (10 - days) * 2,
        });
      } else if (days <= 20) {
        const question = modelNum
          ? `¿Qué necesito para el Modelo ${modelNum} que vence en ${days} días?`
          : `¿Qué pasos seguir antes de mi próxima declaración fiscal?`;
        candidates.push({
          text: question,
          category: 'fiscal',
          urgent: false,
          score: 70,
        });
      }
    }

    // ---- Borradores acumulados ------------------------------------------
    if (ctx.draftInvoicesCount && ctx.draftInvoicesCount >= 3) {
      const n = ctx.draftInvoicesCount;
      candidates.push({
        text: `Tengo ${n} facturas en borrador sin emitir — ¿por qué importa la fecha de emisión?`,
        category: 'invoices',
        urgent: n >= 5,
        score: n >= 5 ? 80 : 55,
      });
    }

    // ---- Cobros pendientes de importancia --------------------------------
    if (ctx.pendingPaymentsAmount && ctx.pendingPaymentsAmount > 0 && !ctx.overduePaymentsCount) {
      const amt = new Intl.NumberFormat('es-ES', {
        style: 'currency',
        currency: 'EUR',
        maximumFractionDigits: 0,
      }).format(ctx.pendingPaymentsAmount);
      candidates.push({
        text: `Tengo ${amt} pendientes de cobro — ¿cómo los gestiono para mejorar mi cashflow?`,
        category: 'cashflow',
        urgent: false,
        score: 60,
      });
    }

    // ---- MRR bajo o sin ingresos ----------------------------------------
    if (typeof ctx.mrr === 'number' && ctx.mrr < 500 && ctx.mrr >= 0) {
      candidates.push({
        text: 'Mis ingresos este trimestre son bajos — ¿tengo que presentar igualmente el Modelo 303?',
        category: 'fiscal',
        urgent: false,
        score: 50,
      });
    }

    // ---- Criterio de caja vs devengo (siempre relevante para IRPF) ------
    if (ctx.taxCriterion === 'CASH') {
      candidates.push({
        text: 'Uso criterio de caja — ¿cómo afecta a mis declaraciones de IVA e IRPF?',
        category: 'fiscal',
        urgent: false,
        score: 45,
      });
    }

    // ---- Retención IRPF reducida (7%) -----------------------------------
    if (ctx.irpfRate === 7) {
      candidates.push({
        text: 'Aplico retención del 7% — ¿hasta cuándo puedo mantenerla y qué condiciones debo cumplir?',
        category: 'fiscal',
        urgent: false,
        score: 42,
      });
    }

    // ---- Muchos clientes (gestión) ---------------------------------------
    if (ctx.activeClients && ctx.activeClients >= 10) {
      candidates.push({
        text: `Con ${ctx.activeClients} clientes activos, ¿debo preocuparme por el Modelo 347?`,
        category: 'clients',
        urgent: false,
        score: 38,
      });
    }

    // ---- Facturas emitidas sin cobrar ------------------------------------
    if (ctx.issuedUnpaidInvoicesCount && ctx.issuedUnpaidInvoicesCount >= 5) {
      candidates.push({
        text: `Tengo ${ctx.issuedUnpaidInvoicesCount} facturas emitidas sin cobrar — ¿cuándo puedo rectificar por deuda incobrable?`,
        category: 'invoices',
        urgent: false,
        score: 35,
      });
    }

    // ---- Plan libre (límite de IA) --------------------------------------
    if (ctx.plan === 'FREE' || ctx.plan === 'STARTER') {
      candidates.push({
        text: '¿Cuáles son las fechas límite de presentación de este trimestre para autónomos?',
        category: 'fiscal',
        urgent: false,
        score: 30,
      });
    }

    // ---- Siempre útil como comodín fiscal --------------------------------
    candidates.push({
      text: '¿Qué gastos profesionales puedo deducirme y cuáles son los límites?',
      category: 'fiscal',
      urgent: false,
      score: 20,
    });
    candidates.push({
      text: '¿Cómo funciona el encadenamiento VeriFactu en Gainora?',
      category: 'invoices',
      urgent: false,
      score: 10,
    });

    // Ordenar por score desc, tomar los 4 mejores
    const sorted = candidates.sort((a, b) => b.score - a.score).slice(0, 4);

    // Si hay menos de 4, rellenar con defaults
    const result = [...sorted];
    for (const d of DEFAULT_STARTERS) {
      if (result.length >= 4) break;
      if (!result.some((r) => r.text === d.text)) {
        result.push({ ...d, score: 0 });
      }
    }

    return result.slice(0, 4).map(({ score: _score, ...s }) => s);
  } catch {
    return DEFAULT_STARTERS;
  }
}
