// ============================================================================
// bizMetricsForAdvisor.ts — Métricas SaaS para asesores B2B2C
// ============================================================================
// El modo asesor (un gestor con N clientes autónomos en Gainora) necesita
// KPIs estándar SaaS para presentar al cliente o monitorizar su cartera:
//
//   - MRR (Monthly Recurring Revenue) — suma cuotas mensuales activas.
//   - ARR (Annual Recurring Revenue) — MRR × 12.
//   - Churn rate — % clientes que cancelaron en el periodo.
//   - Net Revenue Retention — (MRR_final / MRR_inicio) − churn + expansion.
//   - LTV / CAC payback — usando ARPA + churn.
//   - ARPA — ingreso medio por cuenta.
//   - Quick Ratio — (new + expansion) / (churned + contraction).
//
// Funciones puras, deterministas, sin red. Útil tanto para el dashboard
// asesor como para mostrar al cliente final métricas de su propio
// negocio si lo tiene en SaaS.
// ============================================================================

export interface SubscriptionSnapshot {
  /** ID estable de la cuenta. */
  accountId: string;
  /** Estado actual en el periodo. */
  status: 'ACTIVE' | 'CANCELED' | 'TRIAL' | 'PAUSED';
  /** Cuota mensual en euros (último plan vigente). */
  monthlyAmount: number;
  /** YYYY-MM-DD — primera fecha de activación. */
  startedAt: string;
  /** YYYY-MM-DD — fecha cancelación si aplica. */
  canceledAt?: string;
  /** Plan slug (free, essential, pro, max…) para análisis. */
  plan?: string;
}

export interface PeriodRange {
  /** YYYY-MM-01 inclusivo. */
  from: string;
  /** YYYY-MM-DD inclusivo (último día del mes). */
  to: string;
}

export interface BizMetricsInput {
  subscriptions: SubscriptionSnapshot[];
  /** Periodo cerrado a analizar (típicamente mes natural). */
  period: PeriodRange;
  /** Coste medio de adquisición de un cliente (CAC). Opcional. */
  cac?: number;
}

export interface BizMetricsResult {
  /** Suma cuotas mensuales de cuentas ACTIVE al cierre. */
  mrr: number;
  /** MRR × 12. */
  arr: number;
  /** Cuentas activas al inicio. */
  activeAtStart: number;
  /** Cuentas activas al cierre. */
  activeAtEnd: number;
  /** Nuevas cuentas creadas en el periodo (start≥from y status ACTIVE). */
  newAccounts: number;
  /** Cuentas que cancelaron en el periodo. */
  churnedAccounts: number;
  /** Tasa de churn = churnedAccounts / activeAtStart. 0 si nadie al inicio. */
  churnRate: number;
  /** MRR perdido por churn. */
  churnedMrr: number;
  /** ARPA (ingreso medio por cuenta) = mrr / activeAtEnd. */
  arpa: number;
  /** LTV = ARPA / churnRate (proxy básico). Infinity si churn=0. */
  ltv: number;
  /** CAC payback en meses = CAC / ARPA. null si no se proporciona CAC. */
  cacPaybackMonths: number | null;
  /** Quick ratio = newMrr / churnedMrr (>1 = creciendo). */
  quickRatio: number;
}

// ---- helpers --------------------------------------------------------------

function isWithin(dateIso: string, from: string, to: string): boolean {
  return dateIso >= from && dateIso <= to;
}

function isActiveOn(sub: SubscriptionSnapshot, dateIso: string): boolean {
  if (sub.startedAt > dateIso) return false;
  if (sub.canceledAt && sub.canceledAt <= dateIso) return false;
  return sub.status === 'ACTIVE' || (sub.canceledAt !== undefined && sub.canceledAt > dateIso);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

// ---- API ------------------------------------------------------------------

export function computeBizMetrics(input: BizMetricsInput): BizMetricsResult {
  const { subscriptions, period } = input;

  // Fecha "día antes del inicio" — para "active at start"
  const periodStartUtc = new Date(period.from + 'T00:00:00Z');
  const dayBeforeStart = new Date(periodStartUtc.getTime() - 86_400_000).toISOString().slice(0, 10);

  const activeAtStart = subscriptions.filter((s) => isActiveOn(s, dayBeforeStart));
  const activeAtEnd = subscriptions.filter((s) => isActiveOn(s, period.to));

  const newAccounts = subscriptions.filter(
    (s) => isWithin(s.startedAt, period.from, period.to) && s.status === 'ACTIVE',
  ).length;
  const churned = subscriptions.filter(
    (s) => s.canceledAt && isWithin(s.canceledAt, period.from, period.to),
  );
  const churnedAccounts = churned.length;

  const mrr = round2(activeAtEnd.reduce((acc, s) => acc + s.monthlyAmount, 0));
  const arr = round2(mrr * 12);
  const churnedMrr = round2(churned.reduce((a, s) => a + s.monthlyAmount, 0));
  const newMrr = round2(
    subscriptions
      .filter((s) => isWithin(s.startedAt, period.from, period.to) && s.status === 'ACTIVE')
      .reduce((a, s) => a + s.monthlyAmount, 0),
  );

  const arpa = activeAtEnd.length > 0 ? round2(mrr / activeAtEnd.length) : 0;

  const churnRate = activeAtStart.length > 0 ? round4(churnedAccounts / activeAtStart.length) : 0;

  const ltv = churnRate > 0 ? round2(arpa / churnRate) : Infinity;
  const cacPaybackMonths = input.cac !== undefined && arpa > 0 ? round2(input.cac / arpa) : null;

  const quickRatio = churnedMrr > 0 ? round2(newMrr / churnedMrr) : newMrr > 0 ? Infinity : 0;

  return {
    mrr,
    arr,
    activeAtStart: activeAtStart.length,
    activeAtEnd: activeAtEnd.length,
    newAccounts,
    churnedAccounts,
    churnRate,
    churnedMrr,
    arpa,
    ltv,
    cacPaybackMonths,
    quickRatio,
  };
}

/** Serie temporal de MRR mes a mes en un rango. Útil para gráficos. */
export function mrrTimeSeries(
  subscriptions: SubscriptionSnapshot[],
  monthsBack: number = 12,
  endIso: string = new Date().toISOString().slice(0, 10),
): Array<{ month: string; mrr: number; activeAccounts: number }> {
  const result: Array<{ month: string; mrr: number; activeAccounts: number }> = [];
  const endDate = new Date(endIso + 'T00:00:00Z');
  for (let i = monthsBack - 1; i >= 0; i--) {
    const d = new Date(endDate.getTime());
    d.setUTCMonth(d.getUTCMonth() - i);
    // Último día del mes
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
    const lastIso = last.toISOString().slice(0, 10);
    const active = subscriptions.filter((s) => isActiveOn(s, lastIso));
    result.push({
      month: lastIso.slice(0, 7),
      mrr: round2(active.reduce((a, s) => a + s.monthlyAmount, 0)),
      activeAccounts: active.length,
    });
  }
  return result;
}
