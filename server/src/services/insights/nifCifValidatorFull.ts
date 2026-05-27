// ============================================================================
// nifCifValidatorFull.ts — Validador robusto de NIF/NIE/CIF español
// ============================================================================
// Incluye validación de checksum oficial AEAT + clasificación de tipo y
// emisor. Útil para el portal cliente y para validar entradas batch.
// ============================================================================

export type DocumentType = 'NIF' | 'NIE' | 'CIF' | 'INVALID';
export type CifOrganizationType =
  | 'SA' // Sociedad Anónima
  | 'SL' // Sociedad Limitada
  | 'COLECTIVA'
  | 'COMANDITARIA'
  | 'COMUNIDAD_BIENES'
  | 'COOPERATIVA'
  | 'ASOCIACION'
  | 'COMUNIDAD_PROPIETARIOS'
  | 'EXTRANJERA'
  | 'ESPANOLA_PERMANENTE'
  | 'CONGREGACION_RELIGIOSA'
  | 'AGRUPACION_INTERES'
  | 'OTRA';

export interface NifValidationResult {
  raw: string;
  cleaned: string;
  isValid: boolean;
  type: DocumentType;
  /** Solo para CIF. */
  organizationType?: CifOrganizationType;
  /** Indicador letra calculada y letra presentada (debug). */
  expectedLetter?: string;
  providedLetter?: string;
}

const NIF_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';
const CIF_ORG_MAP: Record<string, CifOrganizationType> = {
  A: 'SA',
  B: 'SL',
  C: 'COLECTIVA',
  D: 'COMANDITARIA',
  E: 'COMUNIDAD_BIENES',
  F: 'COOPERATIVA',
  G: 'ASOCIACION',
  H: 'COMUNIDAD_PROPIETARIOS',
  J: 'AGRUPACION_INTERES',
  N: 'EXTRANJERA',
  P: 'OTRA',
  Q: 'OTRA',
  R: 'CONGREGACION_RELIGIOSA',
  S: 'OTRA',
  U: 'OTRA',
  V: 'OTRA',
  W: 'ESPANOLA_PERMANENTE',
};

export function validateNif(raw: string): NifValidationResult {
  const cleaned = (raw ?? '').toUpperCase().replace(/[\s-.]/g, '');

  // NIF persona física: 8 dígitos + letra
  if (/^\d{8}[A-Z]$/.test(cleaned)) {
    const num = parseInt(cleaned.slice(0, 8), 10);
    const expected = NIF_LETTERS[num % 23]!;
    const provided = cleaned[8]!;
    return {
      raw,
      cleaned,
      type: 'NIF',
      isValid: expected === provided,
      expectedLetter: expected,
      providedLetter: provided,
    };
  }

  // NIE: X/Y/Z + 7 dígitos + letra
  if (/^[XYZ]\d{7}[A-Z]$/.test(cleaned)) {
    const prefix = { X: '0', Y: '1', Z: '2' }[cleaned[0] as 'X' | 'Y' | 'Z']!;
    const num = parseInt(prefix + cleaned.slice(1, 8), 10);
    const expected = NIF_LETTERS[num % 23]!;
    const provided = cleaned[8]!;
    return {
      raw,
      cleaned,
      type: 'NIE',
      isValid: expected === provided,
      expectedLetter: expected,
      providedLetter: provided,
    };
  }

  // CIF: letra + 7 dígitos + letra/dígito (con checksum AEAT)
  if (/^[ABCDEFGHJKLMNPQRSUVW]\d{7}[A-J0-9]$/.test(cleaned)) {
    const orgLetter = cleaned[0]!;
    const digits = cleaned.slice(1, 8);
    const control = cleaned[8]!;

    // Cálculo del dígito de control oficial
    let sumEven = 0;
    let sumOdd = 0;
    for (let i = 0; i < 7; i++) {
      const d = parseInt(digits[i]!, 10);
      if (i % 2 === 0) {
        const doubled = d * 2;
        sumOdd += Math.floor(doubled / 10) + (doubled % 10);
      } else {
        sumEven += d;
      }
    }
    const total = sumEven + sumOdd;
    const controlDigit = (10 - (total % 10)) % 10;
    const controlLetter = 'JABCDEFGHI'[controlDigit]!;

    // Para entidades con control numérico (A, B, E, H) → debe ser dígito
    // Para entidades con letra obligatoria (K, P, Q, R, S, N, W) → debe ser letra
    // Las demás aceptan ambos
    const orgRequiresDigit = ['A', 'B', 'E', 'H'].includes(orgLetter);
    const orgRequiresLetter = ['K', 'P', 'Q', 'R', 'S', 'N', 'W'].includes(orgLetter);

    let isValid: boolean;
    if (orgRequiresDigit) {
      isValid = control === String(controlDigit);
    } else if (orgRequiresLetter) {
      isValid = control === controlLetter;
    } else {
      isValid = control === String(controlDigit) || control === controlLetter;
    }

    return {
      raw,
      cleaned,
      type: 'CIF',
      isValid,
      organizationType: CIF_ORG_MAP[orgLetter] ?? 'OTRA',
      expectedLetter: `${controlDigit} o ${controlLetter}`,
      providedLetter: control,
    };
  }

  return { raw, cleaned, type: 'INVALID', isValid: false };
}

/** Valida una lista de NIFs y devuelve un resumen. */
export function validateNifBatch(rawList: string[]): {
  total: number;
  valid: number;
  invalid: number;
  results: NifValidationResult[];
} {
  const results = rawList.map(validateNif);
  return {
    total: rawList.length,
    valid: results.filter((r) => r.isValid).length,
    invalid: results.filter((r) => !r.isValid).length,
    results,
  };
}
