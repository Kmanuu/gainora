// ============================================================================
// sectorBenchmark.ts — Benchmark anónimo por sector (FreeAgent style)
// ============================================================================
// PLAN_UNICIDAD Ola U11.4 — Diego: "FreeAgent UK lo demuestra: NPS sube 18
// puntos cuando enseñas 'autónomos como tú facturan X de media'. Adicción
// real, network effect".
//
// Función pura con k-anonimato (≥5 usuarios por bucket) para preservar
// privacy. NO se exponen valores individuales. NO opt-in = NO se incluye.
// ============================================================================

export interface BenchmarkBucket {
  /** Sector CNAE 2 dígitos */
  sectorCode: string;
  /** Tamaño del bucket */
  count: number;
  /** Mediana de ingresos anuales */
  medianAnnualIncome: number;
  /** Percentil 25 (bottom 25%) */
  p25AnnualIncome: number;
  /** Percentil 75 (top 25%) */
  p75AnnualIncome: number;
  /** Mediana margen % */
  medianMarginPct: number;
  /** Mediana clientes activos */
  medianClientCount: number;
}

export interface UserBenchmark {
  /** Tu posición percentil 0-100 (mayor = mejor) */
  myPercentile: number;
  /** Mensaje humano */
  humanMessage: string;
  /** Sugerencias accionables */
  suggestions: string[];
}

export const K_ANONYMITY_MIN = 5;

/**
 * Computa percentiles de un array ordenado.
 */
function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(idx);
  const upper = Math.ceil(idx);
  if (lower === upper) return sorted[lower]!;
  return sorted[lower]! * (upper - idx) + sorted[upper]! * (idx - lower);
}

export interface BuildBucketInput {
  sectorCode: string;
  members: Array<{
    annualIncome: number;
    marginPct: number;
    clientCount: number;
  }>;
}

export class KAnonymityError extends Error {}

/**
 * Construye bucket de benchmark a partir de los miembros opt-in.
 * Lanza si k-anonimato no se cumple (< 5 usuarios).
 */
export function buildBenchmarkBucket(input: BuildBucketInput): BenchmarkBucket {
  if (input.members.length < K_ANONYMITY_MIN) {
    throw new KAnonymityError(
      `Bucket sector ${input.sectorCode} tiene ${input.members.length} miembros — necesita >=${K_ANONYMITY_MIN}`,
    );
  }

  const incomes = input.members.map((m) => m.annualIncome).sort((a, b) => a - b);
  const margins = input.members.map((m) => m.marginPct).sort((a, b) => a - b);
  const clients = input.members.map((m) => m.clientCount).sort((a, b) => a - b);

  return {
    sectorCode: input.sectorCode,
    count: input.members.length,
    medianAnnualIncome: Math.round(percentile(incomes, 50)),
    p25AnnualIncome: Math.round(percentile(incomes, 25)),
    p75AnnualIncome: Math.round(percentile(incomes, 75)),
    medianMarginPct: Math.round(percentile(margins, 50) * 10) / 10,
    medianClientCount: Math.round(percentile(clients, 50)),
  };
}

export interface CompareUserInput {
  myAnnualIncome: number;
  myMarginPct: number;
  myClientCount: number;
  bucket: BenchmarkBucket;
}

/**
 * Compara al usuario con el bucket de su sector.
 */
export function compareUserToBucket(input: CompareUserInput): UserBenchmark {
  const { myAnnualIncome, bucket } = input;

  // Percentil aproximado del usuario
  let percentile = 50;
  if (myAnnualIncome <= bucket.p25AnnualIncome) {
    // Dentro del bottom 25% — calcular dónde dentro
    const ratio = bucket.p25AnnualIncome > 0 ? myAnnualIncome / bucket.p25AnnualIncome : 1;
    percentile = Math.max(1, Math.round(25 * ratio));
  } else if (myAnnualIncome <= bucket.medianAnnualIncome) {
    const ratio =
      (myAnnualIncome - bucket.p25AnnualIncome) /
      Math.max(1, bucket.medianAnnualIncome - bucket.p25AnnualIncome);
    percentile = 25 + ratio * 25;
  } else if (myAnnualIncome <= bucket.p75AnnualIncome) {
    const ratio =
      (myAnnualIncome - bucket.medianAnnualIncome) /
      Math.max(1, bucket.p75AnnualIncome - bucket.medianAnnualIncome);
    percentile = 50 + ratio * 25;
  } else {
    percentile =
      75 +
      Math.min(
        25,
        ((myAnnualIncome - bucket.p75AnnualIncome) / Math.max(1, bucket.p75AnnualIncome)) * 25,
      );
  }
  percentile = Math.round(percentile);

  const suggestions: string[] = [];
  let humanMessage = '';

  if (percentile >= 75) {
    humanMessage = `Estás en el top 25% de tu sector (CNAE ${bucket.sectorCode}). Facturas ${myAnnualIncome.toLocaleString('es-ES')}€ vs mediana de ${bucket.medianAnnualIncome.toLocaleString('es-ES')}€.`;
    suggestions.push('Considera subir tarifas un 10% — tu mercado lo soporta.');
  } else if (percentile >= 50) {
    humanMessage = `Estás por encima de la mediana de tu sector (${myAnnualIncome.toLocaleString('es-ES')}€ vs ${bucket.medianAnnualIncome.toLocaleString('es-ES')}€).`;
    suggestions.push('Diversifica clientes para acercarte al top 25%.');
  } else if (percentile >= 25) {
    humanMessage = `Estás por debajo de la mediana (${myAnnualIncome.toLocaleString('es-ES')}€ vs ${bucket.medianAnnualIncome.toLocaleString('es-ES')}€). El top 25% del sector factura ${bucket.p75AnnualIncome.toLocaleString('es-ES')}€.`;
    suggestions.push(
      'Revisa tarifas: ¿estás cobrando lo que valéis los profesionales de tu sector?',
    );
    suggestions.push('Aumentar facturas/mes puede ser tu palanca clave.');
  } else {
    humanMessage = `Estás en el bottom 25% del sector. La mediana factura ${bucket.medianAnnualIncome.toLocaleString('es-ES')}€.`;
    suggestions.push(
      'Quizás tu actividad sea estacional o aún esté arrancando. Compara año tras año.',
    );
  }

  if (input.myMarginPct < bucket.medianMarginPct - 5) {
    suggestions.push(
      `Tu margen (${input.myMarginPct.toFixed(0)}%) está por debajo del sector (${bucket.medianMarginPct.toFixed(0)}%). Revisa gastos.`,
    );
  }

  if (input.myClientCount < bucket.medianClientCount * 0.5) {
    suggestions.push(
      `Tienes ${input.myClientCount} clientes vs ${bucket.medianClientCount} mediana. Diversificar reduce riesgo.`,
    );
  }

  return {
    myPercentile: percentile,
    humanMessage,
    suggestions,
  };
}
