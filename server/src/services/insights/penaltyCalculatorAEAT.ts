// ============================================================================
// penaltyCalculatorAEAT.ts — Calculadora de sanciones por presentación fuera de plazo
// ============================================================================
// Reglas oficiales actuales (Ley General Tributaria, art. 27 modificada por
// Ley 11/2021):
//
//   PRESENTACIÓN VOLUNTARIA SIN REQUERIMIENTO PREVIO (recargos):
//     · Hasta 1 mes tarde   →   1% del importe a ingresar.
//     · Más 1 mes, hasta 2  →   2%.
//     · Más 2 meses, hasta 3 →  3%.
//     · Más 3 meses, hasta 4 →  4%.
//     · Más 4 meses, hasta 5 →  5%.
//     · Más 5 meses, hasta 6 →  6%.
//     · Más 6 meses, hasta 7 →  7%.
//     · Más 7 meses, hasta 8 →  8%.
//     · Más 8 meses, hasta 9 →  9%.
//     · Más 9 meses, hasta 10 → 10%.
//     · Más 10 meses, hasta 11 → 11%.
//     · Más 11 meses, hasta 12 → 12%.
//     · Más de 12 meses → 15% + intereses de demora desde mes 12.
//
//   Si la AEAT YA HA REQUERIDO (presentación coercitiva): MULTA 50-150%
//   sobre el importe, según art. 191 LGT (no la cubrimos aquí — el usuario
//   debe consultar gestor en ese caso).
//
//   Interés de demora 2026 (Ley Presupuestos): 4,0625%. Configurable.
// ============================================================================

export interface PenaltyInput {
  /** Importe a ingresar (positivo). Si presenta sin ingresar, no hay sanción
   *  por art. 27, pero podría haber multa por presentar fuera de plazo "no a
   *  ingresar" — fuera de scope. */
  amountDue: number;
  /** YYYY-MM-DD plazo límite oficial. */
  deadlineDate: string;
  /** YYYY-MM-DD día de presentación efectiva. */
  filedDate: string;
  /** Si la AEAT requirió antes de la presentación. */
  hadPreviousRequirement?: boolean;
  /** Tipo interés demora anual. Default 0.040625 (4,0625% 2026). */
  interestRate?: number;
  /** Si la presentación se hizo en pagar dentro de los plazos del recargo y
   *  el ingreso también — descuento 25% sobre el recargo. */
  paidImmediatelyAndCompliant?: boolean;
}

export interface PenaltyResult {
  /** Días de retraso. 0 si no hay retraso. */
  daysLate: number;
  /** Meses completos de retraso (1 = >0 días pero <=30, 2 = >30 ... etc). */
  monthsLate: number;
  /** Recargo en €. */
  surcharge: number;
  /** Porcentaje aplicable. */
  surchargePercent: number;
  /** Intereses de demora si >12 meses. */
  interest: number;
  /** Total a pagar EXTRA (recargo + intereses). */
  totalExtra: number;
  /** Multa por presentación coercitiva si hubo requerimiento (50%-150%). */
  coerciveFineRange?: { min: number; max: number };
  humanMessage: string;
}

// ---- helpers --------------------------------------------------------------

function isoToUtc(iso: string): number {
  return new Date(iso + 'T00:00:00Z').getTime();
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function monthsBetween(from: string, to: string): number {
  // Meses "naturales" según AEAT: redondeo hacia arriba en días.
  const ms = isoToUtc(to) - isoToUtc(from);
  if (ms <= 0) return 0;
  const days = ms / 86_400_000;
  return Math.ceil(days / 30);
}

function surchargePctForMonths(months: number): number {
  if (months <= 0) return 0;
  if (months <= 12) return months; // 1%, 2%, …, 12%
  return 15;
}

// ---- API ------------------------------------------------------------------

export function computeAEATPenalty(input: PenaltyInput): PenaltyResult {
  const ms = isoToUtc(input.filedDate) - isoToUtc(input.deadlineDate);
  const daysLate = ms > 0 ? Math.ceil(ms / 86_400_000) : 0;
  const months = monthsBetween(input.deadlineDate, input.filedDate);
  const rate = input.interestRate ?? 0.040625;

  if (daysLate <= 0) {
    return {
      daysLate: 0,
      monthsLate: 0,
      surcharge: 0,
      surchargePercent: 0,
      interest: 0,
      totalExtra: 0,
      humanMessage: 'Presentación dentro de plazo. Sin recargos.',
    };
  }

  // Si AEAT requirió antes → multa 50%-150%, no recargo del 27
  if (input.hadPreviousRequirement) {
    return {
      daysLate,
      monthsLate: months,
      surcharge: 0,
      surchargePercent: 0,
      interest: 0,
      totalExtra: 0,
      coerciveFineRange: {
        min: round2(input.amountDue * 0.5),
        max: round2(input.amountDue * 1.5),
      },
      humanMessage:
        'Hubo requerimiento previo de la AEAT. La multa puede ser 50%-150% del importe (art. 191 LGT). Consulta gestor inmediatamente.',
    };
  }

  let surchargePct = surchargePctForMonths(months);
  // Descuento 25% si pago inmediato y al corriente
  if (input.paidImmediatelyAndCompliant) {
    surchargePct = round2(surchargePct * 0.75 * 100) / 100;
  }

  const surcharge = round2(input.amountDue * (surchargePct / 100));

  let interest = 0;
  if (months > 12) {
    // Intereses desde el día 365 hasta filedDate
    const interestDays = daysLate - 365;
    if (interestDays > 0) {
      interest = round2(input.amountDue * rate * (interestDays / 365));
    }
  }

  const totalExtra = round2(surcharge + interest);

  let humanMessage: string;
  if (months <= 12) {
    humanMessage = `Presentas con ${daysLate} días de retraso (${months} mes${months > 1 ? 'es' : ''}). Recargo ${surchargePct.toFixed(2)}% = ${surcharge.toFixed(2)} €.${input.paidImmediatelyAndCompliant ? ' Aplicado descuento 25% por pago inmediato.' : ''}`;
  } else {
    humanMessage = `Retraso superior a 12 meses (${daysLate} días). Recargo máximo 15% (${surcharge.toFixed(2)} €) + intereses ${interest.toFixed(2)} € = ${totalExtra.toFixed(2)} € extra.`;
  }

  return {
    daysLate,
    monthsLate: months,
    surcharge,
    surchargePercent: surchargePct,
    interest,
    totalExtra,
    humanMessage,
  };
}
