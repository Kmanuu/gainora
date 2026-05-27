// ============================================================================
// modelo100Calc.ts — Calculadora del IRPF anual (Modelo 100, renta autónomos)
// ============================================================================
// PLAN_DISENO_FRONT B-back — el usuario quiere saber, antes de cierre del año,
// cuánto pagará/devolverá en el Modelo 100. Calculamos por tramos progresivos
// + mínimos personales y por descendientes. Aplicamos retenciones (15%/7%) y
// pagos fraccionados (Modelo 130) para llegar a una "cuota diferencial".
//
// IMPORTANTE: estimación orientativa para profesionales en ESTIMACIÓN DIRECTA
// SIMPLIFICADA. No contempla deducciones por inversión empresarial, vivienda,
// donativos, ni regímenes autonómicos diferentes al estatal por defecto.
//
// Referencias 2026 (Estado, sin tramos autonómicos):
//   Tramos IRPF estatales 2026 (50% estatal + 50% autonómico equivalente,
//   sumados aquí para escala completa):
//
//     0 –   12.450 €      19,00 %
//   12.450 –  20.200 €    24,00 %
//   20.200 –  35.200 €    30,00 %
//   35.200 –  60.000 €    37,00 %
//   60.000 – 300.000 €    45,00 %
//      > 300.000 €        47,00 %
//
//   Mínimo personal base: 5.550 €
//   1er hijo:            2.400 €
//   2º hijo:             2.700 €
//   3er hijo:            4.000 €
//   4º hijo y siguientes: 4.500 € c/u
// ============================================================================

export interface TaxBracket2026 {
  /** Tope superior del tramo (excluyente). null = sin tope (último tramo). */
  upTo: number | null;
  /** Tipo marginal expresado como decimal (0.19, 0.24, …). */
  rate: number;
}

export const TRAMOS_IRPF_2026: TaxBracket2026[] = [
  { upTo: 12450, rate: 0.19 },
  { upTo: 20200, rate: 0.24 },
  { upTo: 35200, rate: 0.3 },
  { upTo: 60000, rate: 0.37 },
  { upTo: 300000, rate: 0.45 },
  { upTo: null, rate: 0.47 },
];

export const MINIMO_PERSONAL_2026 = 5550;
export const MINIMO_POR_HIJO_2026 = [2400, 2700, 4000, 4500];

export interface Modelo100Input {
  /** Ingresos brutos del año (facturación con IVA excluido). */
  grossIncome: number;
  /** Gastos deducibles del año (excl. IVA). */
  deductibleExpenses: number;
  /** Retenciones de IRPF practicadas a tus facturas (e.g. 15% de profesionales). */
  withholdingsReceived: number;
  /** Pagos fraccionados a cuenta (Modelo 130 trimestral acumulado). */
  paymentsOnAccount: number;
  /** Hijos a cargo (descendientes <25 años). Default 0. */
  numChildren?: number;
  /** Edad del contribuyente. <65 = sin bonificación adicional. */
  ageYears?: number;
  /** Otros descuentos personales (deducción por familia numerosa, etc). */
  otherPersonalAllowances?: number;
}

export interface Modelo100Result {
  /** Rendimiento neto = ingresos − gastos. */
  netIncome: number;
  /** Mínimos personales + familiares aplicables. */
  personalAllowance: number;
  /** Base liquidable = neto − mínimos (no negativa). */
  taxableBase: number;
  /** Cuota íntegra calculada por tramos progresivos. */
  grossTaxLiability: number;
  /** Cuota líquida (igual a íntegra en este modelo simplificado). */
  netTaxLiability: number;
  /** Cuota diferencial = líquida − retenciones − pagos a cuenta.
   *  Positivo = a pagar. Negativo = a devolver. */
  differential: number;
  /** "A pagar" o "A devolver". */
  outcome: 'TO_PAY' | 'TO_REFUND' | 'NEUTRAL';
  /** Tipo medio efectivo (cuota líquida / base liquidable). */
  effectiveRate: number;
  /** Tipo marginal aplicado al último euro de base liquidable. */
  marginalRate: number;
  /** Desglose por tramos (cuánto pagó en cada uno). */
  bracketBreakdown: Array<{
    from: number;
    to: number;
    rate: number;
    base: number;
    quota: number;
  }>;
  humanMessage: string;
}

// ---- helpers ---------------------------------------------------------------

/** Calcula la cuota progresiva aplicando los tramos a `base`. Devuelve el total
 *  y un desglose por tramo. */
export function progressiveTax(
  base: number,
  brackets: TaxBracket2026[] = TRAMOS_IRPF_2026,
): {
  total: number;
  breakdown: Array<{ from: number; to: number; rate: number; base: number; quota: number }>;
  marginalRate: number;
} {
  if (base <= 0) return { total: 0, breakdown: [], marginalRate: brackets[0]!.rate };
  let remaining = base;
  let from = 0;
  let total = 0;
  let marginal = brackets[0]!.rate;
  const breakdown: Array<{ from: number; to: number; rate: number; base: number; quota: number }> =
    [];

  for (const b of brackets) {
    const top = b.upTo ?? Infinity;
    const tranche = Math.min(remaining, top - from);
    if (tranche <= 0) continue;
    const quota = round2(tranche * b.rate);
    breakdown.push({
      from,
      to: from + tranche,
      rate: b.rate,
      base: round2(tranche),
      quota,
    });
    total = round2(total + quota);
    marginal = b.rate;
    remaining -= tranche;
    from += tranche;
    if (remaining <= 0) break;
  }
  return { total, breakdown, marginalRate: marginal };
}

/** Mínimo personal por hijos (descendientes). El N-ésimo hijo usa el N-ésimo
 *  importe del array; los siguientes usan el último. */
export function familyMinimum(numChildren: number): number {
  if (numChildren <= 0) return 0;
  let sum = 0;
  for (let i = 0; i < numChildren; i++) {
    const idx = Math.min(i, MINIMO_POR_HIJO_2026.length - 1);
    sum += MINIMO_POR_HIJO_2026[idx]!;
  }
  return sum;
}

function round2(n: number): number {
  // Redondeo a céntimo (medio céntimo hacia arriba).
  return Math.round(n * 100) / 100;
}

// ---- API principal ---------------------------------------------------------

export function calculateModelo100(input: Modelo100Input): Modelo100Result {
  const netIncome = round2(input.grossIncome - input.deductibleExpenses);

  // Mínimos personales y familiares
  const personalBase = MINIMO_PERSONAL_2026;
  const family = familyMinimum(input.numChildren ?? 0);
  const elderlyBonus = (input.ageYears ?? 0) >= 65 ? 1150 : 0;
  const personalAllowance = round2(
    personalBase + family + elderlyBonus + (input.otherPersonalAllowances ?? 0),
  );

  // Base liquidable
  const taxableBase = Math.max(0, round2(netIncome - personalAllowance));

  // Cuota progresiva
  const { total: grossTax, breakdown, marginalRate } = progressiveTax(taxableBase);
  const netTaxLiability = grossTax;

  // Cuota diferencial
  const differential = round2(
    netTaxLiability - input.withholdingsReceived - input.paymentsOnAccount,
  );

  let outcome: Modelo100Result['outcome'];
  if (differential > 0.005) outcome = 'TO_PAY';
  else if (differential < -0.005) outcome = 'TO_REFUND';
  else outcome = 'NEUTRAL';

  const effectiveRate =
    taxableBase > 0 ? round2((netTaxLiability / taxableBase) * 10000) / 10000 : 0;

  const humanMessage = buildHumanMessage(outcome, differential, effectiveRate, marginalRate);

  return {
    netIncome,
    personalAllowance,
    taxableBase,
    grossTaxLiability: grossTax,
    netTaxLiability,
    differential,
    outcome,
    effectiveRate,
    marginalRate,
    bracketBreakdown: breakdown,
    humanMessage,
  };
}

function buildHumanMessage(
  outcome: Modelo100Result['outcome'],
  differential: number,
  effective: number,
  marginal: number,
): string {
  const eff = (effective * 100).toFixed(1);
  const marg = (marginal * 100).toFixed(0);
  const abs = Math.abs(differential).toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (outcome === 'TO_PAY') {
    return `Te saldrá a pagar aproximadamente ${abs} €. Tu tipo medio efectivo es ${eff}% y el marginal ${marg}%. Tienes hasta el 30 de junio para presentarlo.`;
  }
  if (outcome === 'TO_REFUND') {
    return `Te saldrá a devolver aproximadamente ${abs} €. Tu tipo medio efectivo es ${eff}%. Hacienda devuelve en 1-2 meses desde la presentación.`;
  }
  return `Tu cuota diferencial queda en cero — ni a pagar ni a devolver. Tipo medio ${eff}%.`;
}
