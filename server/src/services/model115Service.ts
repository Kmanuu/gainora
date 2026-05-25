// ============================================================================
// model115Service.ts — Modelo 115 AEAT (retenciones IRPF arrendamientos)
// ============================================================================
// PLAN_MARATON ola 2.3 — el autónomo que paga alquiler de un local debe
// retener al arrendador el 19% de la renta y presentar este modelo
// TRIMESTRALMENTE. Plazo: 20 abril/julio/octubre/enero.
//
// Norma:
//   · Art. 100.1.g RIRPF (retención sobre arrendamientos de inmuebles
//     urbanos al 19%).
//   · Orden EHA/3895/2004 (modelo 115).
//   · Manual Práctico IRPF cap. "Retenciones — arrendamientos urbanos".
//
// Excepciones que NO obligan a retener (no entran en este modelo):
//   · Vivienda: si el alquiler es vivienda habitual del trabajador (Art. 4
//     del Reglamento), no se retiene.
//   · Arrendador exento: si el arrendador acredita estar exento del IVA
//     por estar incluido en el grupo 861 del IAE (raro).
//   · Renta anual < 900 € por arrendador.
//
// IMPORTANTE: función pura. El controller filtra los gastos que califican
// como arrendamiento urbano y los pasa aquí.
// ============================================================================

import { round2 } from './profitability.js';

export interface Model115Item {
  /** Identificador del arrendador — para conteo unique */
  landlordId: string;
  /** Renta sin retención (base) */
  base: number;
  /** Retención practicada (típicamente 19% del base) */
  withholding: number;
  /** Si true, es renta en especie (casillas 04-06 separadas) */
  inKind?: boolean;
}

export interface Model115Input {
  year: number;
  quarter: 1 | 2 | 3 | 4;
  items: Model115Item[];
}

export interface Model115Output {
  year: number;
  quarter: 1 | 2 | 3 | 4;
  /** Casillas 01-03: rentas en dinero */
  cash: {
    landlordCount: number;
    baseTotal: number;
    withholdingTotal: number;
  };
  /** Casillas 04-06: rentas en especie */
  inKind: {
    landlordCount: number;
    baseTotal: number;
    withholdingTotal: number;
  };
  /** Casilla 28: total a ingresar */
  totalToPay: number;
}

export const RENTAL_WITHHOLDING_RATE = 0.19;
export const ANNUAL_EXEMPTION_THRESHOLD = 900;

function aggregate(items: Model115Item[]): {
  landlordCount: number;
  baseTotal: number;
  withholdingTotal: number;
} {
  const landlords = new Set<string>();
  let baseTotal = 0;
  let withholdingTotal = 0;
  for (const it of items) {
    landlords.add(it.landlordId);
    baseTotal += it.base;
    withholdingTotal += it.withholding;
  }
  return {
    landlordCount: landlords.size,
    baseTotal: round2(baseTotal),
    withholdingTotal: round2(withholdingTotal),
  };
}

export function build115Summary(input: Model115Input): Model115Output {
  const cash = input.items.filter((it) => !it.inKind);
  const inKind = input.items.filter((it) => it.inKind === true);

  const cashAgg = aggregate(cash);
  const inKindAgg = aggregate(inKind);

  return {
    year: input.year,
    quarter: input.quarter,
    cash: cashAgg,
    inKind: inKindAgg,
    totalToPay: round2(cashAgg.withholdingTotal + inKindAgg.withholdingTotal),
  };
}

export function shouldPresent115(output: Model115Output): boolean {
  return output.totalToPay > 0;
}

/**
 * Helper para que el controller agrupe gastos por arrendador y compruebe
 * si superan el umbral anual de 900€ — por debajo, NO se retiene.
 * Devuelve los arrendadores que CALIFICAN para retención.
 */
export function landlordsAboveAnnualThreshold(annualRentByLandlord: Map<string, number>): string[] {
  const out: string[] = [];
  for (const [landlord, total] of annualRentByLandlord) {
    if (total >= ANNUAL_EXEMPTION_THRESHOLD) {
      out.push(landlord);
    }
  }
  return out;
}
