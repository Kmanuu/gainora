const NIF_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';

/**
 * Valida NIF (DNI), NIE y CIF españoles según algoritmos oficiales AEAT
 * (RD 1065/2007 art. 18-22 y Ley 58/2003 disp. adicional 6ª).
 *
 * @returns null si el valor es válido o está vacío; string de error si no.
 */
export function validateSpanishNif(raw: string): string | null {
  const cleaned = raw.toUpperCase().replace(/[\s.\-]/g, '');
  if (!cleaned) return null;

  // NIE: X/Y/Z + 7 dígitos + letra control
  if (/^[XYZ]\d{7}[A-Z]$/.test(cleaned)) {
    const prefix = cleaned[0] === 'X' ? '0' : cleaned[0] === 'Y' ? '1' : '2';
    const num = parseInt(prefix + cleaned.slice(1, 8), 10);
    return cleaned[8] === NIF_LETTERS[num % 23] ? null : 'NIF/CIF inválido';
  }

  // NIF/DNI: 8 dígitos + letra control (mod-23)
  if (/^\d{8}[A-Z]$/.test(cleaned)) {
    return cleaned[8] === NIF_LETTERS[parseInt(cleaned.slice(0, 8), 10) % 23]
      ? null
      : 'NIF/CIF inválido';
  }

  // CIF: letra org + 7 dígitos + control (dígito o letra)
  if (/^[ABCDEFGHJNPQRSUVW]\d{7}[A-J0-9]$/.test(cleaned)) {
    const digits = cleaned.slice(1, 8);
    let sum = 0;
    for (let i = 0; i < 7; i++) {
      const d = parseInt(digits[i], 10);
      if (i % 2 === 0) {
        // posición impar (1-indexed): multiplicar × 2, si ≥ 10 restar 9
        const x = d * 2;
        sum += x >= 10 ? x - 9 : x;
      } else {
        sum += d;
      }
    }
    const ctrl = (10 - (sum % 10)) % 10;
    const c = cleaned[8];
    // El carácter de control puede ser el dígito o la letra equivalente (J=0, A=1, …, I=9)
    return c === String(ctrl) || c === 'JABCDEFGHI'[ctrl] ? null : 'NIF/CIF inválido';
  }

  return 'NIF/CIF inválido';
}
