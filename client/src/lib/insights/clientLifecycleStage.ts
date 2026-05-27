// ============================================================================
// clientLifecycleStage.ts — Etapas del ciclo de vida del cliente
// ============================================================================
// Para identificar oportunidades de venta y prevenir churn. Etapas:
//
//   - PROSPECT       : Sin facturas emitidas.
//   - NEW            : 1ª factura en los últimos 60 días.
//   - ACTIVE         : Facturación regular en últimos 90 días.
//   - GROWING        : Volumen creciente >20% vs trimestre anterior.
//   - DORMANT        : Sin facturas en 90+ días.
//   - LOST           : Sin facturas en 180+ días o churn explícito.
//   - RECOVERED      : Volvió tras estar DORMANT.
// ============================================================================

export type LifecycleStage =
  | 'PROSPECT'
  | 'NEW'
  | 'ACTIVE'
  | 'GROWING'
  | 'DORMANT'
  | 'LOST'
  | 'RECOVERED';

export interface ClientInvoiceTiny {
  /** YYYY-MM-DD */
  date: string;
  amount: number;
}

export interface ClientLifecycleInput {
  clientId: string;
  clientName: string;
  /** Todas las facturas emitidas (orden no importa). */
  invoices: ClientInvoiceTiny[];
  /** Fecha de referencia "hoy" (YYYY-MM-DD). Default = today. */
  today?: string;
}

export interface ClientLifecycleResult {
  clientId: string;
  clientName: string;
  stage: LifecycleStage;
  /** Días desde la última factura. */
  daysSinceLastInvoice: number | null;
  /** Total facturado todo el histórico. */
  totalRevenue: number;
  /** Total facturado en los últimos 90 días. */
  recentRevenue: number;
  /** Crecimiento % vs trimestre anterior. null si no aplica. */
  growthRate: number | null;
  /** Sugerencia accionable concreta. */
  suggestion: string;
}

// ---- helpers --------------------------------------------------------------

function daysBetween(a: string, b: string): number {
  return Math.round(
    (new Date(b + 'T00:00:00Z').getTime() - new Date(a + 'T00:00:00Z').getTime()) / 86_400_000,
  );
}

// ---- API ------------------------------------------------------------------

export function classifyLifecycle(input: ClientLifecycleInput): ClientLifecycleResult {
  const today = input.today ?? new Date().toISOString().slice(0, 10);
  const invoices = [...input.invoices].sort((a, b) => a.date.localeCompare(b.date));

  if (invoices.length === 0) {
    return {
      clientId: input.clientId,
      clientName: input.clientName,
      stage: 'PROSPECT',
      daysSinceLastInvoice: null,
      totalRevenue: 0,
      recentRevenue: 0,
      growthRate: null,
      suggestion: 'Aún no ha emitido ninguna factura. Envía propuesta inicial.',
    };
  }

  const totalRevenue = round2(invoices.reduce((a, i) => a + i.amount, 0));
  const lastDate = invoices[invoices.length - 1]!.date;
  const firstDate = invoices[0]!.date;
  const daysSinceLast = daysBetween(lastDate, today);

  // Buckets: últimos 90 días vs 90-180 días
  const ninetyAgo = shiftDays(today, -90);
  const oneEightyAgo = shiftDays(today, -180);

  const recentRevenue = round2(
    invoices.filter((i) => i.date >= ninetyAgo).reduce((a, i) => a + i.amount, 0),
  );
  const previousRevenue = round2(
    invoices
      .filter((i) => i.date >= oneEightyAgo && i.date < ninetyAgo)
      .reduce((a, i) => a + i.amount, 0),
  );

  let growthRate: number | null = null;
  if (previousRevenue > 0) {
    growthRate = round4((recentRevenue - previousRevenue) / previousRevenue);
  }

  let stage: LifecycleStage;
  let suggestion: string;

  if (daysSinceLast >= 180) {
    stage = 'LOST';
    suggestion = `Sin actividad en ${daysSinceLast} días. Marca como perdido o lanza campaña de recuperación con descuento.`;
  } else if (daysSinceLast >= 90) {
    stage = 'DORMANT';
    suggestion = `Sin facturas desde hace ${daysSinceLast} días. Contacta personalmente — sigue siendo recuperable.`;
  } else if (daysBetween(firstDate, today) <= 60) {
    stage = 'NEW';
    suggestion = `Cliente nuevo (${daysBetween(firstDate, today)} días). Sigue de cerca la satisfacción inicial.`;
  } else if (previousRevenue === 0 && recentRevenue > 0) {
    stage = 'RECOVERED';
    suggestion = 'Cliente recuperado tras periodo inactivo. Mantén comunicación frecuente.';
  } else if (growthRate !== null && growthRate >= 0.2) {
    stage = 'GROWING';
    suggestion = `Cliente con crecimiento del ${(growthRate * 100).toFixed(0)}%. Ofrécele un plan superior o más servicios.`;
  } else {
    stage = 'ACTIVE';
    suggestion = 'Cliente activo y estable. Mantén la calidad y considera oportunidades de upsell.';
  }

  return {
    clientId: input.clientId,
    clientName: input.clientName,
    stage,
    daysSinceLastInvoice: daysSinceLast,
    totalRevenue,
    recentRevenue,
    growthRate,
    suggestion,
  };
}

function shiftDays(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}
