// ============================================================================
// model347Service.ts — Modelo 347 AEAT (operaciones con terceros > 3.005,06€)
// ============================================================================
// PLAN_MARATON ola 2.5 — declaración INFORMATIVA anual obligatoria si el
// autónomo ha tenido operaciones con un mismo tercero que sumen > 3.005,06€
// en el año natural (IVA incluido). Plazo: febrero del año siguiente.
//
// Norma:
//   · RD 1065/2007 Art. 31-35 (Reglamento Gestión Inspección).
//   · Orden EHA/3012/2008 (Modelo 347).
//   · Manual Práctico IRPF cap. "Obligaciones formales — modelo 347".
//
// Sujetos a declarar (ambas direcciones):
//   · Clientes (ingresos) con operaciones > umbral.
//   · Proveedores (gastos) con operaciones > umbral.
//
// Excluidos:
//   · Operaciones con NIF no español (van al 349 o quedan fuera).
//   · Operaciones ya declaradas en otros modelos (303, 390, 190).
//   · Subvenciones públicas (van al 347 con casilla específica, fuera de
//     este servicio).
//
// IMPORTANTE: función pura. El controller filtra y agrupa por NIF.
// ============================================================================

import { round2 } from './profitability.js';

export const ANNUAL_THRESHOLD_347 = 3005.06;

/** Operación individual de un trimestre con un tercero. */
export interface Model347Operation {
  /** NIF/CIF del tercero — clave de agrupación */
  partyTaxId: string;
  /** Nombre — solo informativo, no afecta agrupación */
  partyName: string;
  /** 'INCOME' para clientes, 'EXPENSE' para proveedores */
  direction: 'INCOME' | 'EXPENSE';
  /** Importe con IVA incluido */
  amountWithVat: number;
  /** Trimestre en que se realizó: 1, 2, 3 o 4 */
  quarter: 1 | 2 | 3 | 4;
}

export interface Model347Input {
  year: number;
  operations: Model347Operation[];
}

export interface Model347PartyRecord {
  partyTaxId: string;
  partyName: string;
  direction: 'INCOME' | 'EXPENSE';
  /** Total anual con IVA */
  annualTotal: number;
  /** Desglose por trimestre */
  quarterly: { Q1: number; Q2: number; Q3: number; Q4: number };
}

export interface Model347Output {
  year: number;
  /** Terceros declarables (suman > umbral) */
  reportableParties: Model347PartyRecord[];
  /** Terceros que NO superan umbral — útil para mostrar al usuario y
   *  evitar la pregunta "¿por qué no aparece X cliente que me factura mucho?" */
  belowThresholdParties: Model347PartyRecord[];
  /** Totales generales */
  totalIncomeReportable: number;
  totalExpenseReportable: number;
  totalReportablePartyCount: number;
}

function emptyQuarterly(): { Q1: number; Q2: number; Q3: number; Q4: number } {
  return { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
}

function addToQuarter(
  q: { Q1: number; Q2: number; Q3: number; Q4: number },
  quarter: 1 | 2 | 3 | 4,
  amount: number,
): void {
  const key = `Q${quarter}` as 'Q1' | 'Q2' | 'Q3' | 'Q4';
  q[key] += amount;
}

/**
 * Agrupa las operaciones por (partyTaxId, direction) y suma anual.
 * Devuelve por separado las que superan el umbral y las que no.
 */
export function build347Summary(input: Model347Input): Model347Output {
  const buckets = new Map<string, Model347PartyRecord>();

  for (const op of input.operations) {
    const key = `${op.direction}:${op.partyTaxId}`;
    if (!buckets.has(key)) {
      buckets.set(key, {
        partyTaxId: op.partyTaxId,
        partyName: op.partyName,
        direction: op.direction,
        annualTotal: 0,
        quarterly: emptyQuarterly(),
      });
    }
    const rec = buckets.get(key)!;
    rec.annualTotal += op.amountWithVat;
    addToQuarter(rec.quarterly, op.quarter, op.amountWithVat);
  }

  const reportableParties: Model347PartyRecord[] = [];
  const belowThresholdParties: Model347PartyRecord[] = [];

  for (const rec of buckets.values()) {
    // Redondear todos los importes a 2 decimales
    rec.annualTotal = round2(rec.annualTotal);
    rec.quarterly.Q1 = round2(rec.quarterly.Q1);
    rec.quarterly.Q2 = round2(rec.quarterly.Q2);
    rec.quarterly.Q3 = round2(rec.quarterly.Q3);
    rec.quarterly.Q4 = round2(rec.quarterly.Q4);

    if (rec.annualTotal > ANNUAL_THRESHOLD_347) {
      reportableParties.push(rec);
    } else {
      belowThresholdParties.push(rec);
    }
  }

  // Orden estable: dirección primero (income antes que expense), luego por total desc.
  reportableParties.sort((a, b) => {
    if (a.direction !== b.direction) {
      return a.direction === 'INCOME' ? -1 : 1;
    }
    return b.annualTotal - a.annualTotal;
  });
  belowThresholdParties.sort((a, b) => {
    if (a.direction !== b.direction) {
      return a.direction === 'INCOME' ? -1 : 1;
    }
    return b.annualTotal - a.annualTotal;
  });

  const totalIncomeReportable = round2(
    reportableParties
      .filter((r) => r.direction === 'INCOME')
      .reduce((s, r) => s + r.annualTotal, 0),
  );
  const totalExpenseReportable = round2(
    reportableParties
      .filter((r) => r.direction === 'EXPENSE')
      .reduce((s, r) => s + r.annualTotal, 0),
  );

  return {
    year: input.year,
    reportableParties,
    belowThresholdParties,
    totalIncomeReportable,
    totalExpenseReportable,
    totalReportablePartyCount: reportableParties.length,
  };
}

export function isPartyReportable(annualTotal: number): boolean {
  return annualTotal > ANNUAL_THRESHOLD_347;
}
