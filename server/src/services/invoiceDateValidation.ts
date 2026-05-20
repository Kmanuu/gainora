/**
 * Validación de fechas para facturas.
 *
 * Política derivada de la normativa Verifactu (RD 1007/2023) y del principio
 * de fiabilidad absoluta: una fecha mal aceptada en facturación legal puede
 * provocar problemas con la AEAT al cliente final.
 *
 * - `issueDate` (fecha de emisión / expedición):
 *   - NUNCA puede ser futura. La factura no se puede emitir antes de existir.
 *   - Puede ser hasta `MAX_ISSUE_DAYS_BACK` días atrás. El RD 1007/2023
 *     permite emitir hasta el día 16 del mes siguiente al de la operación,
 *     así que 60 días cubre con holgura cualquier caso legal real.
 *
 * - `dueDate` (fecha de vencimiento):
 *   - Puede ser nula (factura sin vencimiento explícito).
 *   - Si se indica, NO puede ser anterior a `issueDate`.
 */

/** Margen máximo hacia atrás permitido para `issueDate` (en días). */
export const MAX_ISSUE_DAYS_BACK = 60;

/** Margen máximo hacia delante permitido para `dueDate` desde `issueDate` (en días). 10 años = "razonable". */
export const MAX_DUE_DAYS_FORWARD = 365 * 10;

export interface DateValidationResult {
  ok: boolean;
  error?: string;
}

/**
 * Truncar a inicio del día en UTC. Necesario porque el campo `issueDate` en la
 * BD es `@db.Date` (solo fecha, sin hora) y queremos comparar por día de forma
 * consistente entre clientes en distintas zonas horarias.
 */
function startOfDayUTC(d: Date): Date {
  const out = new Date(d);
  out.setUTCHours(0, 0, 0, 0);
  return out;
}

function diffInDays(a: Date, b: Date): number {
  const msPerDay = 86_400_000;
  return Math.round((startOfDayUTC(a).getTime() - startOfDayUTC(b).getTime()) / msPerDay);
}

/**
 * Valida una fecha de emisión.
 * @param issueDate fecha a validar
 * @param today referencia de "hoy" (inyectable para tests; default = ahora)
 */
export function validateIssueDate(issueDate: Date, today: Date = new Date()): DateValidationResult {
  if (isNaN(issueDate.getTime())) {
    return { ok: false, error: 'La fecha de emisión no es válida.' };
  }

  const days = diffInDays(issueDate, today);

  if (days > 0) {
    return {
      ok: false,
      error:
        'La fecha de emisión no puede ser futura. Verifactu exige que la factura se emita en el momento (o después) de la operación.',
    };
  }

  if (days < -MAX_ISSUE_DAYS_BACK) {
    return {
      ok: false,
      error: `La fecha de emisión no puede ser anterior a ${MAX_ISSUE_DAYS_BACK} días. Para emitir una factura tan antigua, regulariza con una rectificativa.`,
    };
  }

  return { ok: true };
}

/**
 * Valida una fecha de vencimiento contra una de emisión.
 * @param dueDate fecha de vencimiento (puede ser null/undefined → válido)
 * @param issueDate fecha de emisión de referencia
 */
export function validateDueDate(
  dueDate: Date | null | undefined,
  issueDate: Date,
): DateValidationResult {
  if (dueDate === null || dueDate === undefined) return { ok: true };

  if (isNaN(dueDate.getTime())) {
    return { ok: false, error: 'La fecha de vencimiento no es válida.' };
  }

  const days = diffInDays(dueDate, issueDate);

  if (days < 0) {
    return {
      ok: false,
      error: 'La fecha de vencimiento no puede ser anterior a la fecha de emisión.',
    };
  }

  if (days > MAX_DUE_DAYS_FORWARD) {
    return {
      ok: false,
      error:
        'La fecha de vencimiento es demasiado lejana (más de 10 años). Probablemente sea un error.',
    };
  }

  return { ok: true };
}
