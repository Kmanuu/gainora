// ============================================================================
// invoiceSeriesAutoNumbering.ts — Numeración correlativa de facturas
// ============================================================================
// El RD 1619/2012 art. 6.1.a exige numeración correlativa por SERIE dentro de
// cada año fiscal. Este servicio:
//
//   - Genera el siguiente número dada una serie y el año vigente.
//   - Detecta GAPS en una serie (números saltados — siempre prohibido).
//   - Detecta DUPLICADOS en una serie.
//   - Valida formato: típicamente "YYYY/NNN" o "R-YYYY/NNN" (rectificativas).
//   - Soporta múltiples series simultáneas (regular + rectificativa).
//
// Formato preferido (configurable): "2026/001", padding ZEROS, contador
// reinicia cada 1 enero. Otras opciones: "F-2026-1", "2026/SERIE-A/001".
// ============================================================================

export interface SeriesConfig {
  /** Prefijo opcional antes del año. "F-", "R-", "ABO-", etc. */
  prefix?: string;
  /** Separador entre año y número. Default '/'. */
  separator?: string;
  /** Longitud del contador con padding cero. Default 3 (001, 002…). */
  digits?: number;
  /** Si reinicia cada año fiscal. Default true. */
  resetYearly?: boolean;
}

export interface SeriesParseResult {
  prefix: string;
  year: number;
  number: number;
  /** Re-serializar al formato del config. */
  formatted: string;
}

export interface SeriesAuditResult {
  /** Total facturas en la serie/año. */
  count: number;
  /** Números encontrados ordenados. */
  numbers: number[];
  /** Gaps detectados (números entre 1 y max que faltan). */
  gaps: number[];
  /** Duplicados detectados (número → cuántas veces apareció). */
  duplicates: Map<number, number>;
  /** Próximo número a usar. */
  nextNumber: number;
  /** Próxima cadena formateada. */
  nextFormatted: string;
  /** True si la serie está limpia (sin gaps, sin duplicados). */
  ok: boolean;
}

// ---- helpers --------------------------------------------------------------

function pad(n: number, length: number): string {
  return n.toString().padStart(length, '0');
}

// ---- API ------------------------------------------------------------------

export function formatNumber(year: number, number: number, config: SeriesConfig = {}): string {
  const prefix = config.prefix ?? '';
  const sep = config.separator ?? '/';
  const digits = config.digits ?? 3;
  return `${prefix}${year}${sep}${pad(number, digits)}`;
}

/** Intenta parsear un string en `prefix + year + sep + number`. */
export function parseInvoiceNumber(
  raw: string,
  config: SeriesConfig = {},
): SeriesParseResult | null {
  const prefix = config.prefix ?? '';
  const sep = config.separator ?? '/';
  // Construir regex robusto: prefijo + 4 dígitos + sep + dígitos
  const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escapedSep = sep.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`^${escapedPrefix}(\\d{4})${escapedSep}(\\d+)$`);
  const match = raw.match(re);
  if (!match) return null;
  const year = parseInt(match[1]!, 10);
  const number = parseInt(match[2]!, 10);
  if (Number.isNaN(year) || Number.isNaN(number)) return null;
  return {
    prefix,
    year,
    number,
    formatted: formatNumber(year, number, config),
  };
}

/** Audita una serie completa para detectar gaps, duplicados y sugerir
 *  próximo número. */
export function auditSeries(
  rawNumbers: string[],
  year: number,
  config: SeriesConfig = {},
): SeriesAuditResult {
  const parsed = rawNumbers
    .map((r) => parseInvoiceNumber(r, config))
    .filter((p): p is SeriesParseResult => p !== null && p.year === year);

  const numbers = parsed.map((p) => p.number).sort((a, b) => a - b);
  const count = numbers.length;

  // Duplicados
  const counter = new Map<number, number>();
  for (const n of numbers) counter.set(n, (counter.get(n) ?? 0) + 1);
  const duplicates = new Map<number, number>();
  for (const [n, c] of counter) if (c > 1) duplicates.set(n, c);

  // Gaps: del 1 al max, qué falta
  const max = numbers.length > 0 ? Math.max(...numbers) : 0;
  const present = new Set(numbers);
  const gaps: number[] = [];
  for (let i = 1; i <= max; i++) {
    if (!present.has(i)) gaps.push(i);
  }

  const nextNumber = max + 1;
  const nextFormatted = formatNumber(year, nextNumber, config);

  return {
    count,
    numbers,
    gaps,
    duplicates,
    nextNumber,
    nextFormatted,
    ok: gaps.length === 0 && duplicates.size === 0,
  };
}

/** Helper: dado un listado de facturas existentes, devolver el próximo número
 *  para emitir ahora. */
export function nextNumberForSeries(
  existingNumbers: string[],
  year: number,
  config: SeriesConfig = {},
): string {
  return auditSeries(existingNumbers, year, config).nextFormatted;
}

/** Verifica que dos numeraciones consecutivas son válidas (sin gaps). */
export function isConsecutive(prev: string, next: string, config: SeriesConfig = {}): boolean {
  const p = parseInvoiceNumber(prev, config);
  const n = parseInvoiceNumber(next, config);
  if (!p || !n) return false;
  if (p.year !== n.year) {
    // Cambio de año — reset es válido si next.number === 1
    return n.year === p.year + 1 && n.number === 1;
  }
  return n.number === p.number + 1;
}
