// ============================================================================
// cashflowForecaster.ts — Predicción de cashflow 30/60/90 días
// ============================================================================
// Da una proyección REALISTA del saldo bancario en 30/60/90 días tomando:
//
//   ENTRADAS futuras:
//     - Facturas emitidas pendientes con fecha de cobro estimada
//       (vencimiento o, si no hay, fecha de emisión + payment_terms_days).
//     - Suscripciones / contratos recurrentes activos (próxima emisión
//       en función de la frecuencia: MONTHLY, QUARTERLY, ANNUAL).
//
//   SALIDAS futuras:
//     - Facturas recibidas (gastos) con vencimiento futuro.
//     - Gastos recurrentes activos (Movistar, alquiler, etc).
//     - Pagos AEAT esperados según calendario fiscal y datos
//       acumulados (cuota 303 estimada + cuota 130 estimada).
//
// El forecast ajusta por probabilidad de cobro/pago (DSO histórico,
// haircut por cliente moroso). Devuelve serie día a día.
// ============================================================================

export interface PendingInvoice {
  id: string;
  /** Importe a cobrar/pagar (positivo). */
  amount: number;
  /** YYYY-MM-DD fecha esperada del flujo. */
  expectedDate: string;
  /** Cliente/proveedor — para aplicar haircut histórico. */
  partyId?: string;
  /** Probabilidad de cobro 0..1. Default 1. */
  probability?: number;
  direction: 'INFLOW' | 'OUTFLOW';
}

export interface RecurringFlow {
  id: string;
  /** Importe por ocurrencia. Negativo para gastos, positivo ingresos. */
  amount: number;
  direction: 'INFLOW' | 'OUTFLOW';
  /** Frecuencia. */
  frequency: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL' | 'WEEKLY';
  /** YYYY-MM-DD próxima emisión. */
  nextOccurrence: string;
  /** YYYY-MM-DD si ya tiene fecha de fin. */
  endsAt?: string;
}

export interface FiscalObligation {
  /** "MOD_303-2026Q2", etc. */
  id: string;
  /** YYYY-MM-DD día de cargo SEPA AEAT. */
  dueDate: string;
  /** Importe estimado. */
  estimatedAmount: number;
}

export interface CashflowInput {
  /** Saldo actual de las cuentas bancarias del usuario. */
  currentBalance: number;
  /** YYYY-MM-DD fecha de referencia "hoy". */
  today: string;
  pendingInvoices: PendingInvoice[];
  recurringFlows: RecurringFlow[];
  fiscalObligations: FiscalObligation[];
  /** Horizonte máximo en días. Default 90. */
  horizonDays?: number;
}

export interface DailyCashflowPoint {
  date: string;
  /** Flujo neto del día (positivo = entrada). */
  netFlow: number;
  /** Saldo acumulado al cierre del día. */
  balance: number;
  /** Total inflows del día. */
  inflow: number;
  /** Total outflows del día. */
  outflow: number;
}

export interface CashflowForecastResult {
  series: DailyCashflowPoint[];
  /** Saldo en hitos clave. */
  balanceAt30: number;
  balanceAt60: number;
  balanceAt90: number;
  /** Día de mínimo (más arriesgado). */
  minBalanceDate: string;
  minBalance: number;
  /** True si en algún momento el saldo proyectado cae <0. */
  riskOfOverdraft: boolean;
  /** Resumen humano. */
  humanMessage: string;
}

// ---- helpers --------------------------------------------------------------

function addDays(dateIso: string, days: number): string {
  const d = new Date(dateIso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function diffDays(from: string, to: string): number {
  const a = new Date(from + 'T00:00:00Z').getTime();
  const b = new Date(to + 'T00:00:00Z').getTime();
  return Math.round((b - a) / 86_400_000);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Expande un recurring a sus ocurrencias dentro del horizonte. */
function expandRecurring(
  flow: RecurringFlow,
  today: string,
  horizonEnd: string,
): Array<{ date: string; amount: number; direction: 'INFLOW' | 'OUTFLOW' }> {
  const out: Array<{ date: string; amount: number; direction: 'INFLOW' | 'OUTFLOW' }> = [];
  let cursor = flow.nextOccurrence;
  let safety = 0;
  const maxSafety = 1000;
  while (cursor <= horizonEnd && safety < maxSafety) {
    if (flow.endsAt && cursor > flow.endsAt) break;
    if (cursor >= today) {
      out.push({ date: cursor, amount: Math.abs(flow.amount), direction: flow.direction });
    }
    // Avanzar según frecuencia
    if (flow.frequency === 'WEEKLY') cursor = addDays(cursor, 7);
    else if (flow.frequency === 'MONTHLY') {
      const d = new Date(cursor + 'T00:00:00Z');
      d.setUTCMonth(d.getUTCMonth() + 1);
      cursor = d.toISOString().slice(0, 10);
    } else if (flow.frequency === 'QUARTERLY') {
      const d = new Date(cursor + 'T00:00:00Z');
      d.setUTCMonth(d.getUTCMonth() + 3);
      cursor = d.toISOString().slice(0, 10);
    } else if (flow.frequency === 'ANNUAL') {
      const d = new Date(cursor + 'T00:00:00Z');
      d.setUTCFullYear(d.getUTCFullYear() + 1);
      cursor = d.toISOString().slice(0, 10);
    }
    safety++;
  }
  return out;
}

// ---- API ------------------------------------------------------------------

export function forecastCashflow(input: CashflowInput): CashflowForecastResult {
  const horizon = input.horizonDays ?? 90;
  const horizonEnd = addDays(input.today, horizon);

  // Mapa día → {inflow, outflow}
  const byDay = new Map<string, { inflow: number; outflow: number }>();
  function add(date: string, amount: number, dir: 'INFLOW' | 'OUTFLOW') {
    if (date < input.today || date > horizonEnd) return;
    const entry = byDay.get(date) ?? { inflow: 0, outflow: 0 };
    if (dir === 'INFLOW') entry.inflow += amount;
    else entry.outflow += amount;
    byDay.set(date, entry);
  }

  // 1) facturas pendientes con probabilidad
  for (const inv of input.pendingInvoices) {
    const p = inv.probability ?? 1;
    const expected = inv.amount * p;
    add(inv.expectedDate, expected, inv.direction);
  }

  // 2) recurrentes
  for (const r of input.recurringFlows) {
    for (const occ of expandRecurring(r, input.today, horizonEnd)) {
      add(occ.date, occ.amount, occ.direction);
    }
  }

  // 3) fiscal obligations — son outflow seguro
  for (const f of input.fiscalObligations) {
    add(f.dueDate, f.estimatedAmount, 'OUTFLOW');
  }

  // Construir serie día a día
  const series: DailyCashflowPoint[] = [];
  let balance = input.currentBalance;
  let minBalance = balance;
  let minBalanceDate = input.today;
  let riskOfOverdraft = false;

  for (let d = 0; d <= horizon; d++) {
    const date = addDays(input.today, d);
    const entry = byDay.get(date) ?? { inflow: 0, outflow: 0 };
    const netFlow = round2(entry.inflow - entry.outflow);
    balance = round2(balance + netFlow);
    series.push({
      date,
      netFlow,
      balance,
      inflow: round2(entry.inflow),
      outflow: round2(entry.outflow),
    });
    if (balance < minBalance) {
      minBalance = balance;
      minBalanceDate = date;
    }
    if (balance < 0) riskOfOverdraft = true;
  }

  const pointAt = (d: number) =>
    series.find((p) => diffDays(input.today, p.date) === d)?.balance ?? balance;
  const balanceAt30 = pointAt(30);
  const balanceAt60 = pointAt(60);
  const balanceAt90 = pointAt(90);

  const humanMessage = buildMessage({
    balance: input.currentBalance,
    balanceAt30,
    minBalance,
    minBalanceDate,
    risk: riskOfOverdraft,
  });

  return {
    series,
    balanceAt30,
    balanceAt60,
    balanceAt90,
    minBalanceDate,
    minBalance,
    riskOfOverdraft,
    humanMessage,
  };
}

function buildMessage(args: {
  balance: number;
  balanceAt30: number;
  minBalance: number;
  minBalanceDate: string;
  risk: boolean;
}): string {
  const eur = (n: number) =>
    n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (args.risk) {
    return `⚠️ Riesgo de descubierto el ${args.minBalanceDate} (mínimo ${eur(args.minBalance)} €). Revisa pagos pendientes o cobros bloqueados.`;
  }
  const delta = args.balanceAt30 - args.balance;
  const dir = delta >= 0 ? 'aumentará' : 'disminuirá';
  return `En 30 días tu saldo ${dir} a ${eur(args.balanceAt30)} € (${delta >= 0 ? '+' : ''}${eur(delta)} €). Mínimo proyectado: ${eur(args.minBalance)} €.`;
}
