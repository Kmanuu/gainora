// ============================================================================
// format.ts — Funciones de formato reutilizables
// ============================================================================

/** Formatea un número con separadores de miles y decimales en español */
export function fmt(n: number, decimals = 2) {
  return n.toLocaleString('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/** Formatea minutos como "Xh Ym" (o "Xs" si aún no llega a 1m) */
export function fmtDuration(min: number) {
  if (!Number.isFinite(min) || min <= 0) return '0m';
  const totalSec = Math.round(min * 60);
  if (totalSec < 60) return `${totalSec}s`;
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

/** Formatea minutos como "X.Yh" (2.5h, 0.3h...) — útil para KPIs */
export function fmtHours(min: number, decimals = 1) {
  return `${fmt(min / 60, decimals)}h`;
}

/** Formatea segundos como "HH:MM:SS" (para timer) */
export function fmtTimer(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Formatea una fecha ISO como "DD mes YYYY" en español */
export function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/** Formatea una fecha ISO corta como "DD/MM" */
export function fmtDateShort(iso: string) {
  return new Date(iso).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
  });
}

/** Convierte un valor string/number/null a number de forma segura */
export function toNum(v: string | number | null | undefined): number {
  if (v == null) return 0;
  return typeof v === 'number' ? v : parseFloat(v) || 0;
}

/** Formatea moneda en euros */
export function fmtCurrency(n: number, decimals = 2) {
  return `${fmt(n, decimals)} €`;
}

/** Devuelve saludo según la hora */
export function greeting() {
  const h = new Date().getHours();
  if (h < 13) return 'Buenos días';
  if (h < 20) return 'Buenas tardes';
  return 'Buenas noches';
}

// ============================================================================
// Validación de NIF/CIF español (DNI, NIE, CIF) — Art. 5 RGIRPF + AEAT
// ============================================================================

const DNI_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';
const CIF_CONTROL = 'JABCDEFGHI'; // índice 0-9 → letra de control CIF

const DNI_RE = /^[0-9]{8}[A-Z]$/;
const NIE_RE = /^[XYZ][0-9]{7}[A-Z]$/;
const CIF_RE = /^[ABCDEFGHJKLMNPQRSUVW][0-9]{7}[0-9A-J]$/;

function isValidDni(clean: string): boolean {
  const num = parseInt(clean.slice(0, 8), 10);
  return DNI_LETTERS[num % 23] === clean[8];
}

function isValidNie(clean: string): boolean {
  const prefix = clean[0] === 'X' ? '0' : clean[0] === 'Y' ? '1' : '2';
  return isValidDni(prefix + clean.slice(1));
}

function cifControlDigit(digits: string): number {
  let sumOdd = 0;
  let sumEven = 0;
  for (let i = 0; i < 7; i++) {
    const d = parseInt(digits[i], 10);
    if (i % 2 === 0) {
      const doubled = d * 2;
      sumOdd += doubled >= 10 ? doubled - 9 : doubled;
    } else {
      sumEven += d;
    }
  }
  const units = (sumOdd + sumEven) % 10;
  return units === 0 ? 0 : 10 - units;
}

function isValidCif(clean: string): boolean {
  const org = clean[0];
  const expected = cifControlDigit(clean.slice(1, 8));
  const control = clean[8];
  const expectedLetter = CIF_CONTROL[expected];
  const expectedDigit = String(expected);
  if ('PQRSW'.includes(org)) return control === expectedLetter;
  if ('ABEH'.includes(org)) return control === expectedDigit;
  return control === expectedLetter || control === expectedDigit;
}

/**
 * Valida el formato de un NIF/CIF español (DNI, NIE, CIF).
 * Devuelve `null` si es válido o está vacío; string de error si es inválido.
 * NIFs extranjeros (inicio con 2 letras = código de país) no se validan localmente.
 */
export function validateSpanishTaxId(nif: string): string | null {
  const clean = nif.trim().toUpperCase().replace(/[\s.\-]/g, '');
  if (!clean) return null;

  if (DNI_RE.test(clean)) {
    return isValidDni(clean) ? null : 'NIF no válido (letra de control incorrecta)';
  }
  if (NIE_RE.test(clean)) {
    return isValidNie(clean) ? null : 'NIE no válido (letra de control incorrecta)';
  }
  if (CIF_RE.test(clean)) {
    return isValidCif(clean) ? null : 'CIF no válido (dígito de control incorrecto)';
  }

  // Dos letras iniciales = código de país (NIF intracomunitario extranjero) → sin validación local
  if (/^[A-Z]{2}/.test(clean)) return null;

  return 'Formato no reconocido — ej. DNI: 12345678Z · CIF: B12345674 · NIE: X1234567L';
}
