// ============================================================================
// model130Forecast.ts — Proyección del Modelo 130 en curso
// ============================================================================
// El Modelo 130 (pago fraccionado IRPF) se presenta cada trimestre con
// datos acumulados año-natural. El usuario suele preguntar "¿cuánto me
// va a salir este trimestre?" antes de que termine. Este servicio
// proyecta la cuota a presentar usando:
//
//   1. Datos reales hasta hoy (ingresos y gastos acumulados).
//   2. Extrapolación lineal al cierre del trimestre (días restantes).
//   3. Tipo fijo 20% del rendimiento neto acumulado (régimen general
//      profesional sin actividad agraria — el más común).
//   4. Descuento de pagos fraccionados ya presentados en trimestres
//      anteriores del mismo ejercicio.
//
// Devolvemos intervalo de confianza: rango low/expected/high según
// estacionalidad observada en los últimos 4 trimestres (si los hay).
// ============================================================================

export interface QuarterPeriod {
  /** Año fiscal. */
  year: number;
  /** 1-4. */
  quarter: 1 | 2 | 3 | 4;
}

export interface DailyTotals {
  /** YYYY-MM-DD */
  date: string;
  /** Ingresos brutos del día (excluyendo IVA). */
  grossIncome: number;
  /** Gastos deducibles del día (excluyendo IVA). */
  deductibleExpenses: number;
}

export interface Model130ForecastInput {
  /** Trimestre objetivo de la proyección. */
  period: QuarterPeriod;
  /** Datos día a día acumulados del año en curso. */
  daily: DailyTotals[];
  /** Fecha "hoy" — fin de los datos reales. */
  today: string;
  /** Cuotas del 130 ya presentadas este año en trimestres ANTERIORES. */
  previouslyPaid: number;
  /** Histórico opcional de los últimos 4 trimestres para banda de confianza. */
  historicalQuarterTotals?: number[];
  /** Tipo fijo. Default 0.20 (régimen profesional general). */
  taxRate?: number;
}

export interface Model130ForecastResult {
  /** Días completos del trimestre (90, 91 o 92). */
  totalDaysInQuarter: number;
  /** Días con datos reales dentro del trimestre. */
  daysElapsed: number;
  /** Ingresos reales acumulados año natural hasta `today`. */
  realGrossIncomeYTD: number;
  realExpensesYTD: number;
  /** Rendimiento neto ANUAL acumulado hasta hoy. */
  realNetYTD: number;
  /** Proyección del rendimiento neto ANUAL al final del trimestre objetivo. */
  projectedNetEndOfQuarter: number;
  /** Cuota a pagar (20% × neto − pagos previos). Mínimo 0 — el 130 nunca
   *  devuelve, sólo se compensa contra siguiente trimestre. */
  projectedDifferentialPayment: number;
  /** Intervalo de confianza (low / high). */
  confidenceInterval: { low: number; high: number };
  /** Si tenemos suficiente histórico para el intervalo. */
  hasHistoricalSignal: boolean;
  humanMessage: string;
}

// ---- helpers --------------------------------------------------------------

function daysInQuarter(year: number, q: 1 | 2 | 3 | 4): number {
  const startMonth = (q - 1) * 3; // 0,3,6,9
  const start = Date.UTC(year, startMonth, 1);
  const end = Date.UTC(year, startMonth + 3, 1);
  return Math.round((end - start) / 86_400_000);
}

function quarterRange(year: number, q: 1 | 2 | 3 | 4): { fromIso: string; toIso: string } {
  const startMonth = (q - 1) * 3;
  const start = new Date(Date.UTC(year, startMonth, 1));
  const end = new Date(Date.UTC(year, startMonth + 3, 0)); // último día del Q
  return {
    fromIso: start.toISOString().slice(0, 10),
    toIso: end.toISOString().slice(0, 10),
  };
}

function isoToUtc(iso: string): number {
  return Date.UTC(
    parseInt(iso.slice(0, 4), 10),
    parseInt(iso.slice(5, 7), 10) - 1,
    parseInt(iso.slice(8, 10), 10),
  );
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function sum(arr: number[]): number {
  return arr.reduce((a, b) => a + b, 0);
}

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return sum(arr) / arr.length;
}

function stddev(arr: number[]): number {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  const variance = arr.reduce((acc, v) => acc + (v - m) ** 2, 0) / arr.length;
  return Math.sqrt(variance);
}

// ---- API ------------------------------------------------------------------

export function forecastModel130(input: Model130ForecastInput): Model130ForecastResult {
  const rate = input.taxRate ?? 0.2;
  const { period, daily, today, previouslyPaid } = input;
  const range = quarterRange(period.year, period.quarter);
  const totalDays = daysInQuarter(period.year, period.quarter);

  // Datos del año hasta hoy
  const yearStart = `${period.year}-01-01`;
  const todayUtc = isoToUtc(today);
  const yearDataReal = daily.filter((d) => d.date >= yearStart && d.date <= today);

  const realGross = round2(sum(yearDataReal.map((d) => d.grossIncome)));
  const realExp = round2(sum(yearDataReal.map((d) => d.deductibleExpenses)));
  const realNetYTD = round2(realGross - realExp);

  // Días del trimestre transcurridos
  const qStartUtc = isoToUtc(range.fromIso);
  const qEndUtc = isoToUtc(range.toIso);
  const elapsedInQ = Math.max(
    0,
    Math.min(totalDays, Math.round((Math.min(todayUtc, qEndUtc) - qStartUtc) / 86_400_000) + 1),
  );

  // Datos del trimestre actual
  const qData = daily.filter((d) => d.date >= range.fromIso && d.date <= range.toIso);
  const qGross = sum(qData.map((d) => d.grossIncome));
  const qExp = sum(qData.map((d) => d.deductibleExpenses));
  const qNet = qGross - qExp;

  // Proyección del trimestre al cierre (extrapolación lineal)
  let projectedQNet: number;
  if (elapsedInQ <= 0) {
    projectedQNet = 0;
  } else if (todayUtc >= qEndUtc) {
    projectedQNet = qNet; // trimestre cerrado
  } else {
    const dailyAvg = qNet / elapsedInQ;
    projectedQNet = dailyAvg * totalDays;
  }

  // Neto anual proyectado al cierre del trimestre objetivo
  // (= real previo a este Q + proyección de este Q)
  const yearBeforeQ = daily
    .filter((d) => d.date >= yearStart && d.date < range.fromIso)
    .reduce((acc, d) => acc + d.grossIncome - d.deductibleExpenses, 0);
  const projectedNetEnd = round2(yearBeforeQ + projectedQNet);

  // Cuota: rate × neto − previamente pagado
  const grossCuota = round2(Math.max(0, projectedNetEnd) * rate);
  const diff = round2(Math.max(0, grossCuota - previouslyPaid));

  // Intervalo de confianza usando histórico
  let low = diff;
  let high = diff;
  let hasSignal = false;
  if (input.historicalQuarterTotals && input.historicalQuarterTotals.length >= 3) {
    hasSignal = true;
    const sd = stddev(input.historicalQuarterTotals);
    const seasonal = sd / Math.max(1, mean(input.historicalQuarterTotals));
    const wiggle = round2(diff * seasonal);
    low = round2(Math.max(0, diff - wiggle));
    high = round2(diff + wiggle);
  }

  const humanMessage = buildMessage({
    quarter: period.quarter,
    elapsed: elapsedInQ,
    total: totalDays,
    diff,
    low,
    high,
    hasSignal,
  });

  return {
    totalDaysInQuarter: totalDays,
    daysElapsed: elapsedInQ,
    realGrossIncomeYTD: realGross,
    realExpensesYTD: realExp,
    realNetYTD: realNetYTD,
    projectedNetEndOfQuarter: projectedNetEnd,
    projectedDifferentialPayment: diff,
    confidenceInterval: { low, high },
    hasHistoricalSignal: hasSignal,
    humanMessage,
  };
}

function buildMessage(args: {
  quarter: 1 | 2 | 3 | 4;
  elapsed: number;
  total: number;
  diff: number;
  low: number;
  high: number;
  hasSignal: boolean;
}): string {
  const pct = Math.round((args.elapsed / args.total) * 100);
  const eur = (n: number) =>
    n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const base = `Q${args.quarter}: llevas ${pct}% del trimestre (${args.elapsed}/${args.total} días). Proyección Modelo 130: ${eur(args.diff)} €.`;
  if (args.hasSignal) {
    return `${base} Banda de confianza basada en histórico: ${eur(args.low)} € — ${eur(args.high)} €.`;
  }
  return `${base} Aún sin histórico suficiente para banda de confianza.`;
}
