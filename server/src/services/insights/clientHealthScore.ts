// ============================================================================
// clientHealthScore.ts — Score de salud de cliente 0-100
// ============================================================================
// Para que el autónomo identifique de un vistazo qué clientes son problemáticos.
//
// Señales (peso entre paréntesis):
//
//   - on_time_rate          (30%) cobros antes o el día del vencimiento.
//   - avg_days_late         (25%) promedio de días de retraso.
//   - bad_debt_rate         (20%) % facturas impagadas o regularizadas.
//   - frequency_score       (10%) regularidad (más reciente → más alto).
//   - volume_score          (10%) ingresos generados (top quartile).
//   - dispute_rate           (5%) % facturas con incidencias / abonos.
//
// Score 100 = cliente impecable. <40 = "rojo" (Adriana le tiene miedo).
// ============================================================================

export interface ClientInvoiceSummary {
  invoiceId: string;
  issueDate: string;
  /** YYYY-MM-DD vencimiento. */
  dueDate: string;
  /** YYYY-MM-DD fecha de cobro real. Null si aún no se ha cobrado. */
  paidAt: string | null;
  /** Importe total (positivo). */
  amount: number;
  /** True si la factura terminó anulada o rectificada (bad debt). */
  badDebt: boolean;
  /** True si hubo abono / disputa. */
  hadDispute?: boolean;
}

export interface ClientHealthInput {
  clientId: string;
  clientName: string;
  invoices: ClientInvoiceSummary[];
  /** Para el frequency_score: cuánto tiempo lleva con nosotros. Default 12 meses. */
  windowMonths?: number;
  /** Para volume_score: total facturado del top cliente este año. */
  topClientYearlyVolume?: number;
}

export interface ClientHealthResult {
  clientId: string;
  clientName: string;
  score: number; // 0-100
  rating: 'GREEN' | 'YELLOW' | 'RED' | 'NEW';
  signals: {
    onTimeRate: number;
    avgDaysLate: number;
    badDebtRate: number;
    frequencyScore: number;
    volumeScore: number;
    disputeRate: number;
  };
  recommendations: string[];
}

// ---- helpers --------------------------------------------------------------

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function isoDiffDays(a: string, b: string): number {
  const da = new Date(a + 'T00:00:00Z').getTime();
  const db = new Date(b + 'T00:00:00Z').getTime();
  return Math.round((db - da) / 86_400_000);
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

// ---- API ------------------------------------------------------------------

export function computeClientHealth(input: ClientHealthInput): ClientHealthResult {
  const { invoices } = input;

  if (invoices.length === 0) {
    return {
      clientId: input.clientId,
      clientName: input.clientName,
      score: 50,
      rating: 'NEW',
      signals: {
        onTimeRate: 0,
        avgDaysLate: 0,
        badDebtRate: 0,
        frequencyScore: 0,
        volumeScore: 0,
        disputeRate: 0,
      },
      recommendations: ['Cliente sin historial — observar primeros cobros.'],
    };
  }

  const paid = invoices.filter((i) => i.paidAt !== null);
  const onTime = paid.filter((i) => i.paidAt! <= i.dueDate).length;
  const onTimeRate = paid.length > 0 ? round2(onTime / paid.length) : 0;

  const lateDays = paid.map((i) => isoDiffDays(i.dueDate, i.paidAt!)).filter((d) => d > 0);
  const avgDaysLate =
    lateDays.length > 0 ? round2(lateDays.reduce((a, b) => a + b, 0) / lateDays.length) : 0;

  const badDebtRate = round2(invoices.filter((i) => i.badDebt).length / invoices.length);
  const disputeRate = round2(invoices.filter((i) => i.hadDispute).length / invoices.length);

  // Frequency score: media inversamente proporcional al gap más reciente
  const sortedByDate = [...invoices].sort((a, b) => a.issueDate.localeCompare(b.issueDate));
  const gaps: number[] = [];
  for (let i = 1; i < sortedByDate.length; i++) {
    gaps.push(isoDiffDays(sortedByDate[i - 1]!.issueDate, sortedByDate[i]!.issueDate));
  }
  const avgGap = gaps.length > 0 ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 365;
  const windowDays = (input.windowMonths ?? 12) * 30;
  // 1 → muy frecuente (gap <= 30), 0 → infrecuente (gap >= windowDays)
  const frequencyScore = round2(clamp01(1 - avgGap / windowDays));

  // Volume score: fracción del top cliente
  const myYearlyVolume = invoices.reduce((a, i) => a + i.amount, 0);
  const top = input.topClientYearlyVolume ?? myYearlyVolume;
  const volumeScore = round2(clamp01(myYearlyVolume / Math.max(1, top)));

  // Componentes ponderados (0..100 cada uno antes de pesar)
  const onTimePts = onTimeRate * 100; // peso 30%
  const avgLatePts = Math.max(0, 100 - avgDaysLate * 3); // 30 días → 10 pts; 0 días → 100 pts; peso 25%
  const badDebtPts = (1 - badDebtRate) * 100; // peso 20%
  const freqPts = frequencyScore * 100; // peso 10%
  const volPts = volumeScore * 100; // peso 10%
  const dispPts = (1 - disputeRate) * 100; // peso 5%

  const raw =
    onTimePts * 0.3 +
    avgLatePts * 0.25 +
    badDebtPts * 0.2 +
    freqPts * 0.1 +
    volPts * 0.1 +
    dispPts * 0.05;
  const score = Math.round(Math.max(0, Math.min(100, raw)));

  let rating: ClientHealthResult['rating'];
  if (score >= 75) rating = 'GREEN';
  else if (score >= 50) rating = 'YELLOW';
  else rating = 'RED';

  const recommendations = buildRecommendations({
    onTimeRate,
    avgDaysLate,
    badDebtRate,
    disputeRate,
    frequencyScore,
    rating,
  });

  return {
    clientId: input.clientId,
    clientName: input.clientName,
    score,
    rating,
    signals: {
      onTimeRate,
      avgDaysLate,
      badDebtRate,
      frequencyScore,
      volumeScore,
      disputeRate,
    },
    recommendations,
  };
}

function buildRecommendations(args: {
  onTimeRate: number;
  avgDaysLate: number;
  badDebtRate: number;
  disputeRate: number;
  frequencyScore: number;
  rating: 'GREEN' | 'YELLOW' | 'RED' | 'NEW';
}): string[] {
  const recs: string[] = [];
  if (args.rating === 'GREEN') {
    recs.push('Cliente saludable. Mantener relación.');
  }
  if (args.avgDaysLate >= 15) {
    recs.push(
      `Paga con un retraso medio de ${args.avgDaysLate} días — considera vencimiento más corto o adelantar recordatorios.`,
    );
  }
  if (args.badDebtRate >= 0.05) {
    recs.push('Tiene historial de impagos — exigir pago al contado o factura simplificada.');
  }
  if (args.disputeRate >= 0.05) {
    recs.push(
      'Más del 5% de facturas con incidencia — revisa términos por escrito antes de aceptar nuevos encargos.',
    );
  }
  if (args.frequencyScore < 0.2 && args.rating !== 'NEW') {
    recs.push('Cliente esporádico — un esfuerzo extra puede aumentar la recurrencia.');
  }
  if (args.rating === 'RED') {
    recs.push('Cliente de alto riesgo — evalúa si conviene mantenerlo en cartera.');
  }
  return recs;
}
