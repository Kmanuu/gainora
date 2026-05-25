// Validación de NIF / NIE / CIF españoles (sin llamada de red).
// Retorna null si el formato y dígito de control son correctos,
// o un mensaje de error en castellano si no lo son.

const NIF_CONTROL = 'TRWAGMYFPDXBNJZSQVHLCKE';
const CIF_CONTROL_LETTERS = 'JABCDEFGHI';

function nifControlValid(digits: string, letter: string): boolean {
  return NIF_CONTROL[parseInt(digits, 10) % 23] === letter.toUpperCase();
}

function cifControlValid(digits: string, lastChar: string): boolean {
  // Dígitos en posición impar (1ª, 3ª, 5ª, 7ª) → se doblan; en par (2ª, 4ª, 6ª) → directo.
  let sum = 0;
  for (let i = 0; i < 7; i++) {
    const d = parseInt(digits[i], 10);
    if (i % 2 === 0) {
      const doubled = d * 2;
      sum += doubled >= 10 ? doubled - 9 : doubled;
    } else {
      sum += d;
    }
  }
  const controlDigit = (10 - (sum % 10)) % 10;
  const c = lastChar.toUpperCase();
  return c === String(controlDigit) || c === CIF_CONTROL_LETTERS[controlDigit];
}

export function validateSpanishTaxId(value: string): string | null {
  if (!value || !value.trim()) return null;
  const clean = value.trim().toUpperCase().replace(/[\s.-]/g, '');

  const nifMatch = /^(\d{8})([A-Z])$/.exec(clean);
  if (nifMatch) {
    return nifControlValid(nifMatch[1], nifMatch[2])
      ? null
      : 'Letra de control incorrecta para este NIF';
  }

  const nieMatch = /^([XYZ])(\d{7})([A-Z])$/.exec(clean);
  if (nieMatch) {
    const prefix = nieMatch[1] === 'X' ? '0' : nieMatch[1] === 'Y' ? '1' : '2';
    return nifControlValid(prefix + nieMatch[2], nieMatch[3])
      ? null
      : 'Letra de control incorrecta para este NIE';
  }

  // CIF: letra + 7 dígitos + carácter de control (dígito o letra A–J)
  const cifMatch = /^([ABCDEFGHJKLMNPQRSUVW])(\d{7})([0-9A-J])$/.exec(clean);
  if (cifMatch) {
    return cifControlValid(cifMatch[2], cifMatch[3])
      ? null
      : 'Dígito de control incorrecto para este CIF';
  }

  return 'Formato no válido. Usa NIF (12345678A), NIE (X1234567Z) o CIF (B12345674)';
}
