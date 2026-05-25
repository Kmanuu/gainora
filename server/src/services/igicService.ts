// ============================================================================
// igicService.ts — Impuesto General Indirecto Canario (IGIC, modelo 420)
// ============================================================================
// PLAN_MARATON ola 5.1 — Canarias NO tributa IVA: tiene IGIC (Impuesto
// General Indirecto Canario) regulado por la Hacienda Canaria, no AEAT.
// El modelo 420 es el equivalente trimestral del 303.
//
// Tipos IGIC vigentes 2026 (BOC):
//   · 0%   — operaciones exentas
//   · 3%   — tipo reducido (servicios sanitarios, transporte)
//   · 7%   — tipo general
//   · 9.5% — vehículos
//   · 15%  — tipos especiales (lujo, ciertos servicios)
//   · 20%  — labores del tabaco
//
// Estructura del 420 (simplificada):
//   · Régimen general: bases y cuotas por cada tipo IGIC repercutido.
//   · IGIC soportado deducible.
//   · Resultado: repercutido − soportado deducible.
//   · A ingresar o a compensar.
//
// IMPORTANTE: función pura. El controller (cuando exista) filtra
// invoices/expenses de un tenant con `taxRegime = IGIC_CANARIAS` y agrega.
// ============================================================================

import { round2 } from './profitability.js';

export const IGIC_RATES = [0, 3, 7, 9.5, 15, 20] as const;
export type IgicRate = (typeof IGIC_RATES)[number];

export interface IgicLine {
  rate: IgicRate;
  base: number;
  quota: number;
}

export interface IgicQuarterInput {
  year: number;
  quarter: 1 | 2 | 3 | 4;
  /** IGIC repercutido (cobrado a clientes) por tipo */
  repercutido: IgicLine[];
  /** IGIC soportado deducible (en gastos) por tipo */
  soportadoDeducible: IgicLine[];
  /** Saldo a compensar de trimestres anteriores. >0 si arrastramos negativo. */
  saldoACompensarAnterior?: number;
}

export interface IgicLineTotals {
  rate: IgicRate;
  base: number;
  quota: number;
}

export interface IgicQuarterOutput {
  year: number;
  quarter: 1 | 2 | 3 | 4;
  repercutidoBreakdown: IgicLineTotals[];
  soportadoBreakdown: IgicLineTotals[];
  totalRepercutido: number;
  totalSoportadoDeducible: number;
  /** repercutido − soportado − saldo anterior */
  resultadoLiquidacion: number;
  /** Si > 0, a ingresar */
  aIngresar: number;
  /** Si < 0, a compensar en siguientes */
  aCompensar: number;
}

function aggregateByRate(lines: IgicLine[]): IgicLineTotals[] {
  const map = new Map<IgicRate, { base: number; quota: number }>();
  for (const r of IGIC_RATES) {
    map.set(r, { base: 0, quota: 0 });
  }
  for (const l of lines) {
    const m = map.get(l.rate);
    if (!m) continue; // tipo no estándar — se descarta defensivamente
    m.base += l.base;
    m.quota += l.quota;
  }
  return Array.from(map.entries())
    .map(([rate, totals]) => ({
      rate,
      base: round2(totals.base),
      quota: round2(totals.quota),
    }))
    .filter((l) => l.base > 0 || l.quota > 0);
}

/**
 * Calcula el modelo 420 del trimestre. Devuelve repercutido por tipo,
 * soportado deducible por tipo, resultado y si toca ingresar o compensar.
 */
export function build420Summary(input: IgicQuarterInput): IgicQuarterOutput {
  const repercutidoBreakdown = aggregateByRate(input.repercutido);
  const soportadoBreakdown = aggregateByRate(input.soportadoDeducible);

  const totalRepercutido = round2(repercutidoBreakdown.reduce((s, l) => s + l.quota, 0));
  const totalSoportadoDeducible = round2(soportadoBreakdown.reduce((s, l) => s + l.quota, 0));

  const saldoAnterior = input.saldoACompensarAnterior ?? 0;
  const resultadoLiquidacion = round2(totalRepercutido - totalSoportadoDeducible - saldoAnterior);

  return {
    year: input.year,
    quarter: input.quarter,
    repercutidoBreakdown,
    soportadoBreakdown,
    totalRepercutido,
    totalSoportadoDeducible,
    resultadoLiquidacion,
    aIngresar: resultadoLiquidacion > 0 ? resultadoLiquidacion : 0,
    aCompensar: resultadoLiquidacion < 0 ? -resultadoLiquidacion : 0,
  };
}

export function isValidIgicRate(rate: number): rate is IgicRate {
  return (IGIC_RATES as readonly number[]).includes(rate);
}
