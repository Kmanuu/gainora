// Validador de NIF/NIE/CIF español con checksum oficial AEAT.
// Portado de server/src/services/insights/nifCifValidatorFull.ts (lógica idéntica).

export type NifType = 'NIF' | 'NIE' | 'CIF' | 'INVALID';

export interface NifResult {
  isValid: boolean;
  type: NifType;
}

const NIF_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';

export function validateNif(raw: string): NifResult {
  const s = (raw ?? '').toUpperCase().replace(/[\s-.]/g, '');

  // NIF persona física: 8 dígitos + letra
  if (/^\d{8}[A-Z]$/.test(s)) {
    const expected = NIF_LETTERS[parseInt(s.slice(0, 8), 10) % 23];
    return { type: 'NIF', isValid: expected === s[8] };
  }

  // NIE: X/Y/Z + 7 dígitos + letra
  if (/^[XYZ]\d{7}[A-Z]$/.test(s)) {
    const prefix = s[0] === 'X' ? '0' : s[0] === 'Y' ? '1' : '2';
    const expected = NIF_LETTERS[parseInt(prefix + s.slice(1, 8), 10) % 23];
    return { type: 'NIE', isValid: expected === s[8] };
  }

  // CIF: letra-org + 7 dígitos + control
  if (/^[ABCDEFGHJKLMNPQRSUVW]\d{7}[A-J0-9]$/.test(s)) {
    const org = s[0]!;
    const digits = s.slice(1, 8);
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
    const controlDigit = (10 - ((sumEven + sumOdd) % 10)) % 10;
    const controlLetter = 'JABCDEFGHI'[controlDigit]!;
    const provided = s[8]!;
    let isValid: boolean;
    if (['A', 'B', 'E', 'H'].includes(org)) {
      isValid = provided === String(controlDigit);
    } else if (['K', 'P', 'Q', 'R', 'S', 'N', 'W'].includes(org)) {
      isValid = provided === controlLetter;
    } else {
      isValid = provided === String(controlDigit) || provided === controlLetter;
    }
    return { type: 'CIF', isValid };
  }

  return { type: 'INVALID', isValid: false };
}

/** Devuelve mensaje de error si el NIF es inválido, o undefined si es válido o vacío. */
export function nifError(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const result = validateNif(trimmed);
  if (result.isValid) return undefined;
  if (result.type === 'INVALID') return 'Formato no reconocido (NIF, NIE o CIF esperado)';
  return `${result.type} inválido — dígito de control incorrecto`;
}
