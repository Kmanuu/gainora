// ============================================================================
// seasonalityDetector.ts — Detecta patrones estacionales en facturación
// ============================================================================
// Útil para predecir cashflow más realista: si históricamente facturas el 30%
// en Q4 (Navidad), no debes esperar Q4 igual que Q1.
//
// Devuelve coeficientes mensuales (12) y trimestrales (4) que multiplican
// la media histórica.
// ============================================================================

export interface MonthlyHistoryEntry {
  /** YYYY-MM */
  yearMonth: string;
  revenue: number;
}

export interface SeasonalityResult {
  /** Coeficientes mensuales: [1.0 = neutral, 1.2 = 20% sobre media, 0.8 = -20%] */
  monthlyCoefficients: number[];
  quarterlyCoefficients: number[];
  averageMonthlyRevenue: number;
  /** Mes con mayor coeficiente. */
  peakMonth: number;
  troughMonth: number;
  /** True si hay al menos 12 meses de historia. */
  hasReliableSignal: boolean;
  humanMessage: string;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export function detectSeasonality(history: MonthlyHistoryEntry[]): SeasonalityResult {
  if (history.length === 0) {
    return {
      monthlyCoefficients: new Array(12).fill(1),
      quarterlyCoefficients: new Array(4).fill(1),
      averageMonthlyRevenue: 0,
      peakMonth: 1,
      troughMonth: 1,
      hasReliableSignal: false,
      humanMessage: 'Sin histórico — se asume distribución uniforme.',
    };
  }

  // Suma y conteo por mes-del-año
  const monthBuckets: Array<{ sum: number; count: number }> = Array.from({ length: 12 }, () => ({
    sum: 0,
    count: 0,
  }));
  for (const e of history) {
    const month = parseInt(e.yearMonth.slice(5, 7), 10) - 1;
    if (month < 0 || month > 11) continue;
    monthBuckets[month]!.sum += e.revenue;
    monthBuckets[month]!.count += 1;
  }

  const monthAverages = monthBuckets.map((b) => (b.count > 0 ? b.sum / b.count : 0));
  const totalAverage = monthAverages.reduce((a, b) => a + b, 0) / 12;

  const monthlyCoefficients = monthAverages.map((avg) =>
    totalAverage > 0 ? round3(avg / totalAverage) : 1,
  );

  // Quarterly = media de los 3 meses del trimestre
  const quarterlyCoefficients = [0, 1, 2, 3].map((q) => {
    const slice = monthlyCoefficients.slice(q * 3, q * 3 + 3);
    return round3(slice.reduce((a, b) => a + b, 0) / 3);
  });

  let peakMonth = 1;
  let troughMonth = 1;
  let peakValue = monthlyCoefficients[0]!;
  let troughValue = monthlyCoefficients[0]!;
  monthlyCoefficients.forEach((c, i) => {
    if (c > peakValue) {
      peakValue = c;
      peakMonth = i + 1;
    }
    if (c < troughValue) {
      troughValue = c;
      troughMonth = i + 1;
    }
  });

  const hasReliableSignal = history.length >= 12;
  const humanMessage = hasReliableSignal
    ? `Pico en ${MONTH_NAMES[peakMonth - 1]} (×${peakValue.toFixed(2)}). Valle en ${MONTH_NAMES[troughMonth - 1]} (×${troughValue.toFixed(2)}).`
    : `Sólo ${history.length} meses de historia — necesitas 12+ para señal fiable.`;

  return {
    monthlyCoefficients,
    quarterlyCoefficients,
    averageMonthlyRevenue: Math.round(totalAverage * 100) / 100,
    peakMonth,
    troughMonth,
    hasReliableSignal,
    humanMessage,
  };
}
