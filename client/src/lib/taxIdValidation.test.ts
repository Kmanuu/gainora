import { describe, it, expect } from 'vitest';
import { validateSpanishTaxId } from './taxIdValidation';

// Valores de control calculados manualmente con el algoritmo oficial AEAT.

describe('validateSpanishTaxId — NIF', () => {
  it('acepta campo vacío (NIF es opcional)', () => {
    expect(validateSpanishTaxId('')).toBeNull();
    expect(validateSpanishTaxId('  ')).toBeNull();
  });

  it('acepta 00000000T (0 % 23 = 0 → T)', () => {
    expect(validateSpanishTaxId('00000000T')).toBeNull();
  });

  it('acepta 12345678Z (12345678 % 23 = 14 → Z)', () => {
    expect(validateSpanishTaxId('12345678Z')).toBeNull();
  });

  it('acepta con espacios y puntos (se normalizan)', () => {
    expect(validateSpanishTaxId('12.345.678-Z')).toBeNull();
    expect(validateSpanishTaxId(' 12345678Z ')).toBeNull();
  });

  it('rechaza NIF con letra incorrecta', () => {
    expect(validateSpanishTaxId('12345678A')).toMatch(/letra/i);
  });

  it('rechaza NIF de 7 dígitos (formato inválido)', () => {
    expect(validateSpanishTaxId('1234567Z')).toMatch(/formato/i);
  });
});

describe('validateSpanishTaxId — NIE', () => {
  // X + "00000000" → misma lógica que NIF 000000000 % 23 = 0 → T
  it('acepta X0000000T (X→0, 00000000 % 23 = 0 → T)', () => {
    expect(validateSpanishTaxId('X0000000T')).toBeNull();
  });

  // Y1234567: prefijo Y→1, número 11234567, 11234567 % 23 = ?
  // 11234567 / 23 = 488459.43…, 23 × 488459 = 11234557, rem = 10 → X
  it('acepta Y1234567X (Y→1, 11234567 % 23 = 10 → X)', () => {
    expect(validateSpanishTaxId('Y1234567X')).toBeNull();
  });

  it('acepta en minúsculas (se normaliza)', () => {
    expect(validateSpanishTaxId('x0000000t')).toBeNull();
  });

  it('rechaza NIE con letra incorrecta', () => {
    expect(validateSpanishTaxId('X0000000A')).toMatch(/letra/i);
  });
});

describe('validateSpanishTaxId — CIF', () => {
  // B12345674: suma = 26, control = (10-6)%10 = 4 ✓
  it('acepta B12345674 (control dígito = 4)', () => {
    expect(validateSpanishTaxId('B12345674')).toBeNull();
  });

  // B12345674 → control letra = JABCDEFGHI[4] = D; B1234567D también válido
  it('acepta B1234567D (control letra = D)', () => {
    expect(validateSpanishTaxId('B1234567D')).toBeNull();
  });

  // B00000000: suma = 0, control = 0, letra = J
  it('acepta B00000000 (suma=0, control=0)', () => {
    expect(validateSpanishTaxId('B00000000')).toBeNull();
  });

  it('acepta B0000000J (equivalente letra de control)', () => {
    expect(validateSpanishTaxId('B0000000J')).toBeNull();
  });

  it('rechaza CIF con dígito de control incorrecto', () => {
    expect(validateSpanishTaxId('B12345675')).toMatch(/control/i);
  });

  it('rechaza si empieza por letra de NIF (I, O, T…)', () => {
    // T no está en el juego de letras CIF → cae en "formato no válido"
    expect(validateSpanishTaxId('T12345678')).toMatch(/formato/i);
  });
});

describe('validateSpanishTaxId — formatos inválidos', () => {
  it('rechaza texto libre', () => {
    expect(validateSpanishTaxId('empresa SL')).toMatch(/formato/i);
  });

  it('rechaza demasiados dígitos sin letra', () => {
    expect(validateSpanishTaxId('123456789')).toMatch(/formato/i);
  });
});
