// nif.ts — Validación de identificadores fiscales españoles (DNI / NIE / CIF)
//
// Fuente normativa: RD 1065/2007 art. 18-22 + algoritmos AEAT publicados.

const NIF_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';
const CIF_CHECK = 'JABCDEFGHI';

/**
 * Valida un NIF/CIF/NIE español.
 * Devuelve `null` si es válido (o está vacío), o un string de error si no lo es.
 *
 * Formatos reconocidos:
 *   - DNI: 8 dígitos + letra de control  (ej. 12345678Z)
 *   - NIE: X/Y/Z + 7 dígitos + letra     (ej. X1234567L)
 *   - CIF: letra org + 7 dígitos + ctrl   (ej. B12345678 / B1234567D)
 */
export function validateSpanishNif(raw: string): string | null {
  const v = raw.trim().toUpperCase();
  if (!v) return null;

  // --- DNI: 8 dígitos + letra de control ---
  if (/^[0-9]{8}[A-Z]$/.test(v)) {
    const n = parseInt(v.slice(0, 8), 10);
    return NIF_LETTERS[n % 23] === v[8] ? null : 'Letra de control incorrecta';
  }

  // --- NIE: X/Y/Z + 7 dígitos + letra de control ---
  if (/^[XYZ][0-9]{7}[A-Z]$/.test(v)) {
    const map: Record<string, string> = { X: '0', Y: '1', Z: '2' };
    const n = parseInt(map[v[0]] + v.slice(1, 8), 10);
    return NIF_LETTERS[n % 23] === v[8] ? null : 'Letra de control incorrecta';
  }

  // --- CIF: letra org + 7 dígitos + dígito o letra de control ---
  if (/^[ABCDEFGHJNPQRSUVW][0-9]{7}[0-9A-J]$/.test(v)) {
    const digits = v.slice(1, 8);
    let sum = 0;
    for (let i = 0; i < 7; i++) {
      const d = parseInt(digits[i], 10);
      if (i % 2 === 0) {
        // posiciones impares (1ª, 3ª, 5ª, 7ª): multiplicar por 2
        const x = d * 2;
        sum += x > 9 ? x - 9 : x;
      } else {
        // posiciones pares (2ª, 4ª, 6ª): sumar directamente
        sum += d;
      }
    }
    const control = (10 - (sum % 10)) % 10;
    const ch = v[8];
    return ch === String(control) || ch === CIF_CHECK[control]
      ? null
      : 'Dígito de control incorrecto';
  }

  return 'Formato no reconocido (ej. 12345678Z o B12345678)';
}
