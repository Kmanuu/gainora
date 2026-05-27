// ============================================================================
// sectorBenchmarkLite.ts — Comparador rápido vs sector (sin BD)
// ============================================================================
// Permite al autónomo ver si está por debajo/encima del promedio de su sector
// y CCAA. Datos estáticos del INE-2025 y EpA — orientativos, no oficiales.
//
// Para uso real se debería sustituir con el bench k-anónimo de marketplace,
// pero esta versión rápida no requiere BD.
// ============================================================================

export type ProfessionalSector =
  | 'CONSULTING_IT'
  | 'DESIGN_CREATIVE'
  | 'COACHING'
  | 'LAW'
  | 'ACCOUNTING'
  | 'MARKETING'
  | 'PHOTOGRAPHY'
  | 'WRITING_TRANSLATION'
  | 'PSYCHOLOGY'
  | 'ARCHITECTURE'
  | 'OTHER';

export interface SectorBenchmark {
  sector: ProfessionalSector;
  /** Mediana anual del sector en €. */
  medianAnnualRevenue: number;
  /** Percentil 25 anual. */
  p25Revenue: number;
  /** Percentil 75 anual. */
  p75Revenue: number;
  /** Ratio gasto/ingreso típico (0.15 = 15%). */
  typicalExpenseRatio: number;
  /** Días medios de cobro (DSO). */
  typicalDso: number;
}

// Datos estáticos basados en EpA 2024-25 (orientativos).
const SECTORS: Record<ProfessionalSector, SectorBenchmark> = {
  CONSULTING_IT: {
    sector: 'CONSULTING_IT',
    medianAnnualRevenue: 48000,
    p25Revenue: 32000,
    p75Revenue: 75000,
    typicalExpenseRatio: 0.12,
    typicalDso: 38,
  },
  DESIGN_CREATIVE: {
    sector: 'DESIGN_CREATIVE',
    medianAnnualRevenue: 28000,
    p25Revenue: 18000,
    p75Revenue: 42000,
    typicalExpenseRatio: 0.15,
    typicalDso: 30,
  },
  COACHING: {
    sector: 'COACHING',
    medianAnnualRevenue: 32000,
    p25Revenue: 18000,
    p75Revenue: 55000,
    typicalExpenseRatio: 0.1,
    typicalDso: 14,
  },
  LAW: {
    sector: 'LAW',
    medianAnnualRevenue: 42000,
    p25Revenue: 28000,
    p75Revenue: 70000,
    typicalExpenseRatio: 0.18,
    typicalDso: 45,
  },
  ACCOUNTING: {
    sector: 'ACCOUNTING',
    medianAnnualRevenue: 38000,
    p25Revenue: 26000,
    p75Revenue: 58000,
    typicalExpenseRatio: 0.16,
    typicalDso: 30,
  },
  MARKETING: {
    sector: 'MARKETING',
    medianAnnualRevenue: 36000,
    p25Revenue: 22000,
    p75Revenue: 60000,
    typicalExpenseRatio: 0.2,
    typicalDso: 35,
  },
  PHOTOGRAPHY: {
    sector: 'PHOTOGRAPHY',
    medianAnnualRevenue: 24000,
    p25Revenue: 15000,
    p75Revenue: 40000,
    typicalExpenseRatio: 0.25,
    typicalDso: 25,
  },
  WRITING_TRANSLATION: {
    sector: 'WRITING_TRANSLATION',
    medianAnnualRevenue: 22000,
    p25Revenue: 14000,
    p75Revenue: 36000,
    typicalExpenseRatio: 0.08,
    typicalDso: 40,
  },
  PSYCHOLOGY: {
    sector: 'PSYCHOLOGY',
    medianAnnualRevenue: 30000,
    p25Revenue: 18000,
    p75Revenue: 48000,
    typicalExpenseRatio: 0.12,
    typicalDso: 7,
  },
  ARCHITECTURE: {
    sector: 'ARCHITECTURE',
    medianAnnualRevenue: 38000,
    p25Revenue: 24000,
    p75Revenue: 62000,
    typicalExpenseRatio: 0.22,
    typicalDso: 50,
  },
  OTHER: {
    sector: 'OTHER',
    medianAnnualRevenue: 30000,
    p25Revenue: 18000,
    p75Revenue: 50000,
    typicalExpenseRatio: 0.15,
    typicalDso: 35,
  },
};

export interface BenchmarkInput {
  sector: ProfessionalSector;
  myAnnualRevenue: number;
  myAnnualExpenses: number;
  myDso?: number;
}

export interface BenchmarkResult {
  sector: ProfessionalSector;
  benchmark: SectorBenchmark;
  myPercentile: number;
  /** Resultado revenue: 'BELOW_P25', 'AVERAGE', 'TOP_QUARTILE'. */
  band: 'BOTTOM_25' | 'MIDDLE' | 'TOP_25';
  myExpenseRatio: number;
  /** "Mejor que sector" si <typicalExpenseRatio - 3pp. */
  expenseRatioBand: 'BETTER' | 'AVERAGE' | 'WORSE';
  dsoBand?: 'BETTER' | 'AVERAGE' | 'WORSE';
  humanMessage: string;
}

// ---- API ------------------------------------------------------------------

export function compareSectorBenchmark(input: BenchmarkInput): BenchmarkResult {
  const bench = SECTORS[input.sector];

  // Percentil aproximado
  let percentile: number;
  if (input.myAnnualRevenue <= bench.p25Revenue) {
    percentile = Math.max(1, Math.round((input.myAnnualRevenue / bench.p25Revenue) * 25));
  } else if (input.myAnnualRevenue >= bench.p75Revenue) {
    const cap = Math.min(
      99,
      75 + Math.round(((input.myAnnualRevenue - bench.p75Revenue) / bench.p75Revenue) * 25),
    );
    percentile = cap;
  } else {
    const ratio =
      (input.myAnnualRevenue - bench.p25Revenue) / (bench.p75Revenue - bench.p25Revenue);
    percentile = Math.round(25 + ratio * 50);
  }

  let band: BenchmarkResult['band'];
  if (percentile < 25) band = 'BOTTOM_25';
  else if (percentile >= 75) band = 'TOP_25';
  else band = 'MIDDLE';

  const myExpenseRatio =
    input.myAnnualRevenue > 0
      ? Math.round((input.myAnnualExpenses / input.myAnnualRevenue) * 10000) / 10000
      : 0;

  let expenseRatioBand: BenchmarkResult['expenseRatioBand'];
  if (myExpenseRatio < bench.typicalExpenseRatio - 0.03) expenseRatioBand = 'BETTER';
  else if (myExpenseRatio > bench.typicalExpenseRatio + 0.03) expenseRatioBand = 'WORSE';
  else expenseRatioBand = 'AVERAGE';

  let dsoBand: BenchmarkResult['dsoBand'] | undefined;
  if (typeof input.myDso === 'number') {
    if (input.myDso < bench.typicalDso - 7) dsoBand = 'BETTER';
    else if (input.myDso > bench.typicalDso + 7) dsoBand = 'WORSE';
    else dsoBand = 'AVERAGE';
  }

  const humanMessage = buildMessage(input.sector, percentile, band, expenseRatioBand);

  return {
    sector: input.sector,
    benchmark: bench,
    myPercentile: percentile,
    band,
    myExpenseRatio,
    expenseRatioBand,
    dsoBand,
    humanMessage,
  };
}

function buildMessage(
  sector: ProfessionalSector,
  percentile: number,
  band: BenchmarkResult['band'],
  expRatioBand: BenchmarkResult['expenseRatioBand'],
): string {
  const sectorLabels: Record<ProfessionalSector, string> = {
    CONSULTING_IT: 'consultoría IT',
    DESIGN_CREATIVE: 'diseño/creativo',
    COACHING: 'coaching',
    LAW: 'abogacía',
    ACCOUNTING: 'asesoría',
    MARKETING: 'marketing',
    PHOTOGRAPHY: 'fotografía',
    WRITING_TRANSLATION: 'redacción/traducción',
    PSYCHOLOGY: 'psicología',
    ARCHITECTURE: 'arquitectura',
    OTHER: 'tu sector',
  };
  const label = sectorLabels[sector];
  const bandText =
    band === 'TOP_25'
      ? `🏆 Top 25% (P${percentile})`
      : band === 'BOTTOM_25'
        ? `📉 Bottom 25% (P${percentile})`
        : `↔ Banda media (P${percentile})`;
  const expText =
    expRatioBand === 'BETTER'
      ? 'Ratio gastos mejor que el sector.'
      : expRatioBand === 'WORSE'
        ? 'Ratio gastos peor que el sector — revisa.'
        : 'Ratio gastos en línea con el sector.';
  return `Comparado con ${label}: ${bandText}. ${expText}`;
}

export function listSectors(): ProfessionalSector[] {
  return Object.keys(SECTORS) as ProfessionalSector[];
}

export function getSectorBenchmark(sector: ProfessionalSector): SectorBenchmark {
  return SECTORS[sector];
}
