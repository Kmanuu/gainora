// ============================================================================
// igicCalculator.ts — Calculadora IGIC Canarias (0%, 3%, 7%, 9.5%, 15%, 20%)
// ============================================================================
// El IGIC sustituye al IVA en Canarias. Tiene tipos diferentes y se declara
// con modelos propios (420 trimestral, 425 anual). Esta calculadora:
//   - Aplica los tipos vigentes Canarias 2026
//   - Calcula cuota IGIC repercutida y soportada
//   - Diferencia operaciones interiores Canarias vs Península
//   - Mensaje humano explicando tipo aplicado
// ============================================================================

export type IgicRate = 0 | 3 | 7 | 9.5 | 15 | 20;

export const VALID_IGIC_RATES: IgicRate[] = [0, 3, 7, 9.5, 15, 20];

export interface IgicLine {
  base: number;
  rate: IgicRate;
  description?: string;
}

export interface IgicCalculationInput {
  /** Líneas IGIC repercutido (factura emitida). */
  charged: IgicLine[];
  /** Líneas IGIC soportado (factura recibida). */
  paid: IgicLine[];
}

export interface IgicCalculationResult {
  totalChargedBase: number;
  totalChargedQuota: number;
  totalPaidBase: number;
  totalPaidQuota: number;
  /** Cuota a pagar (positiva) o a devolver (negativa). */
  net: number;
  /** Desglose por tipo. */
  breakdown: Array<{
    rate: IgicRate;
    chargedBase: number;
    chargedQuota: number;
    paidBase: number;
    paidQuota: number;
  }>;
  /** True si todos los tipos son válidos. */
  isValid: boolean;
  invalidLines: number;
  humanMessage: string;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function isValidIgicRate(rate: number): rate is IgicRate {
  return (VALID_IGIC_RATES as number[]).includes(rate);
}

export function calculateIgic(input: IgicCalculationInput): IgicCalculationResult {
  let invalidLines = 0;

  const breakdownMap = new Map<
    IgicRate,
    { chargedBase: number; chargedQuota: number; paidBase: number; paidQuota: number }
  >();
  for (const r of VALID_IGIC_RATES) {
    breakdownMap.set(r, { chargedBase: 0, chargedQuota: 0, paidBase: 0, paidQuota: 0 });
  }

  for (const l of input.charged) {
    if (!isValidIgicRate(l.rate)) {
      invalidLines++;
      continue;
    }
    const entry = breakdownMap.get(l.rate)!;
    entry.chargedBase += l.base;
    entry.chargedQuota += l.base * (l.rate / 100);
  }

  for (const l of input.paid) {
    if (!isValidIgicRate(l.rate)) {
      invalidLines++;
      continue;
    }
    const entry = breakdownMap.get(l.rate)!;
    entry.paidBase += l.base;
    entry.paidQuota += l.base * (l.rate / 100);
  }

  const breakdown = [...breakdownMap.entries()]
    .filter(([, v]) => v.chargedBase > 0 || v.paidBase > 0)
    .map(([rate, v]) => ({
      rate,
      chargedBase: round2(v.chargedBase),
      chargedQuota: round2(v.chargedQuota),
      paidBase: round2(v.paidBase),
      paidQuota: round2(v.paidQuota),
    }));

  const totalChargedBase = round2(breakdown.reduce((a, b) => a + b.chargedBase, 0));
  const totalChargedQuota = round2(breakdown.reduce((a, b) => a + b.chargedQuota, 0));
  const totalPaidBase = round2(breakdown.reduce((a, b) => a + b.paidBase, 0));
  const totalPaidQuota = round2(breakdown.reduce((a, b) => a + b.paidQuota, 0));

  const net = round2(totalChargedQuota - totalPaidQuota);
  const isValid = invalidLines === 0;

  let humanMessage: string;
  if (net > 0) {
    humanMessage = `IGIC a pagar: ${net.toFixed(2)} €. Se declara en Modelo 420 trimestral.`;
  } else if (net < 0) {
    humanMessage = `IGIC a tu favor: ${Math.abs(net).toFixed(2)} €. Se compensa en siguiente trimestre o solicitas devolución en 425 anual.`;
  } else {
    humanMessage = 'IGIC cero — no hay diferencial este periodo.';
  }
  if (!isValid) humanMessage += ` ⚠️ ${invalidLines} líneas con tipo IGIC inválido.`;

  return {
    totalChargedBase,
    totalChargedQuota,
    totalPaidBase,
    totalPaidQuota,
    net,
    breakdown,
    isValid,
    invalidLines,
    humanMessage,
  };
}
