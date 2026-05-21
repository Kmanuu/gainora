// ============================================================================
// validators.ts — Validadores de formato para campos de formulario
// ============================================================================

const NIF_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';

/**
 * Valida el formato de un NIF/NIE/CIF español.
 * Retorna null si es válido (o si está vacío — campo opcional).
 * Retorna mensaje de error si el formato es incorrecto.
 *
 * Reglas:
 *   NIF (persona física): 8 dígitos + letra de control (módulo 23)
 *   NIE (extranjero):     X/Y/Z + 7 dígitos + letra de control (X→0, Y→1, Z→2)
 *   CIF (empresa):        1 letra + 7 dígitos + 1 carácter alfanumérico
 */
export function validateSpanishTaxId(raw: string): string | null {
  const taxId = raw.trim().toUpperCase();
  if (!taxId) return null;

  // NIF: 8 dígitos + letra
  if (/^\d{8}[A-Z]$/.test(taxId)) {
    const num = parseInt(taxId.slice(0, 8), 10);
    const expected = NIF_LETTERS[num % 23];
    if (taxId[8] !== expected) {
      return `NIF incorrecto — la letra de control debería ser ${expected}`;
    }
    return null;
  }

  // NIE: X, Y o Z + 7 dígitos + letra
  if (/^[XYZ]\d{7}[A-Z]$/.test(taxId)) {
    const prefix = taxId[0] === 'X' ? '0' : taxId[0] === 'Y' ? '1' : '2';
    const num = parseInt(prefix + taxId.slice(1, 8), 10);
    const expected = NIF_LETTERS[num % 23];
    if (taxId[8] !== expected) {
      return `NIE incorrecto — la letra de control debería ser ${expected}`;
    }
    return null;
  }

  // CIF: letra inicial + 7 dígitos + 1 carácter (dígito o letra)
  // Solo validamos el formato; el dígito de control del CIF admite ambas
  // representaciones (numérica y letra) según el tipo de entidad, por lo
  // que no rechazamos en base al control para evitar falsos negativos.
  if (/^[ABCDEFGHJKLMNPQRSUVW]\d{7}[A-Z0-9]$/.test(taxId)) {
    return null;
  }

  return 'Formato no reconocido. Ej: 12345678Z (NIF), X1234567Z (NIE), A28015865 (CIF)';
}

/**
 * Valida el formato básico de un email.
 * Retorna null si es válido o está vacío.
 */
export function validateEmail(raw: string): string | null {
  const email = raw.trim();
  if (!email) return null;
  // RFC 5322 básico: usuario@dominio.tld
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return 'Email no válido';
  }
  return null;
}
