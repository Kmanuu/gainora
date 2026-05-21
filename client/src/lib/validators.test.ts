import { describe, it, expect } from 'vitest';
import { validateSpanishTaxId, validateEmail } from './validators';

// ============================================================================
// validateSpanishTaxId
// ============================================================================

describe('validateSpanishTaxId — campo vacío', () => {
  it('retorna null para cadena vacía (campo opcional)', () => {
    expect(validateSpanishTaxId('')).toBeNull();
    expect(validateSpanishTaxId('   ')).toBeNull();
  });
});

describe('validateSpanishTaxId — NIF persona física', () => {
  // La letra se calcula como NIF_LETTERS[número % 23]
  // 12345678 % 23 = 14  →  índice 14 en 'TRWAGMYFPDXBNJZSQVHLCKE' = 'Z'
  it('acepta NIF con letra de control correcta', () => {
    expect(validateSpanishTaxId('12345678Z')).toBeNull();
  });

  it('acepta NIF en minúsculas (normaliza internamente)', () => {
    expect(validateSpanishTaxId('12345678z')).toBeNull();
  });

  it('rechaza NIF con letra de control incorrecta', () => {
    expect(validateSpanishTaxId('12345678A')).toMatch(/NIF incorrecto/);
  });

  it('rechaza NIF con solo 7 dígitos', () => {
    expect(validateSpanishTaxId('1234567Z')).toMatch(/Formato no reconocido/);
  });

  it('rechaza NIF con 9 dígitos sin letra', () => {
    expect(validateSpanishTaxId('123456789')).toMatch(/Formato no reconocido/);
  });
});

describe('validateSpanishTaxId — NIE extranjero', () => {
  // X + 1234567 → 01234567 → 1234567 % 23 = 1234567 mod 23
  // 1234567 / 23 = 53676.39... → 53676 * 23 = 1234548 → 1234567 - 1234548 = 19
  // NIF_LETTERS[19] = 'L'
  it('acepta NIE X con letra de control correcta', () => {
    expect(validateSpanishTaxId('X1234567L')).toBeNull();
  });

  // Y = 1, por tanto 11234567 % 23
  // 11234567 / 23 = 488459.43... → 488459 * 23 = 11234557 → 11234567 - 11234557 = 10
  // NIF_LETTERS[10] = 'X' (posición 10 en TRWAGMYFPDXBNJZSQVHLCKE)
  it('acepta NIE Y con letra de control correcta', () => {
    expect(validateSpanishTaxId('Y1234567X')).toBeNull();
  });

  it('rechaza NIE con letra de control incorrecta', () => {
    expect(validateSpanishTaxId('X1234567A')).toMatch(/NIE incorrecto/);
  });

  it('rechaza NIE con prefijo inválido (no es X/Y/Z ni CIF)', () => {
    // 'T' no es prefijo NIE (X/Y/Z) ni tipo CIF — formato totalmente inválido
    expect(validateSpanishTaxId('T1234567Z')).toMatch(/Formato no reconocido/);
  });
});

describe('validateSpanishTaxId — CIF empresa', () => {
  it('acepta CIF con formato correcto (letra + 7 dígitos + dígito)', () => {
    expect(validateSpanishTaxId('A28015865')).toBeNull();
  });

  it('acepta CIF con formato correcto (letra + 7 dígitos + letra control)', () => {
    expect(validateSpanishTaxId('B28015868')).toBeNull();
  });

  it('acepta CIF de asociación (G)', () => {
    expect(validateSpanishTaxId('G12345674')).toBeNull();
  });

  it('rechaza CIF con menos de 7 dígitos', () => {
    expect(validateSpanishTaxId('A2801586')).toMatch(/Formato no reconocido/);
  });

  it('rechaza CIF con letra inicial no válida', () => {
    // 'I' no es tipo CIF válido
    expect(validateSpanishTaxId('I12345674')).toMatch(/Formato no reconocido/);
  });
});

describe('validateSpanishTaxId — formatos inválidos genéricos', () => {
  it('rechaza cadenas aleatorias', () => {
    expect(validateSpanishTaxId('hola')).toMatch(/Formato no reconocido/);
    expect(validateSpanishTaxId('123')).toMatch(/Formato no reconocido/);
    expect(validateSpanishTaxId('!!!!!!!!!')).toMatch(/Formato no reconocido/);
  });
});

// ============================================================================
// validateEmail
// ============================================================================

describe('validateEmail', () => {
  it('retorna null para email vacío (campo opcional)', () => {
    expect(validateEmail('')).toBeNull();
    expect(validateEmail('   ')).toBeNull();
  });

  it('acepta emails válidos', () => {
    expect(validateEmail('user@example.com')).toBeNull();
    expect(validateEmail('name.surname+tag@domain.co.uk')).toBeNull();
    expect(validateEmail('  user@domain.es  ')).toBeNull();
  });

  it('rechaza emails sin @', () => {
    expect(validateEmail('nodomain')).toMatch(/no válido/);
  });

  it('rechaza emails sin dominio', () => {
    expect(validateEmail('user@')).toMatch(/no válido/);
  });

  it('rechaza emails sin TLD', () => {
    expect(validateEmail('user@domain')).toMatch(/no válido/);
  });

  it('rechaza emails con espacios internos', () => {
    expect(validateEmail('us er@domain.com')).toMatch(/no válido/);
  });
});
