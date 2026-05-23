import { describe, it, expect } from 'vitest';
import { validateSpanishNif } from './nif';

// ============================================================================
// validateSpanishNif — DNI / NIE / CIF
// ============================================================================

describe('validateSpanishNif — vacío / whitespace', () => {
  it('string vacío → null (campo opcional)', () => {
    expect(validateSpanishNif('')).toBeNull();
  });
  it('solo espacios → null', () => {
    expect(validateSpanishNif('   ')).toBeNull();
  });
});

describe('validateSpanishNif — DNI', () => {
  it('12345678Z válido', () => {
    // 12345678 % 23 = 14 → Z
    expect(validateSpanishNif('12345678Z')).toBeNull();
  });
  it('00000000T válido', () => {
    // 0 % 23 = 0 → T
    expect(validateSpanishNif('00000000T')).toBeNull();
  });
  it('00000001R válido', () => {
    // 1 % 23 = 1 → R
    expect(validateSpanishNif('00000001R')).toBeNull();
  });
  it('acepta minúsculas', () => {
    expect(validateSpanishNif('12345678z')).toBeNull();
  });
  it('acepta espacios al inicio/fin', () => {
    expect(validateSpanishNif('  12345678Z  ')).toBeNull();
  });
  it('letra de control incorrecta → error', () => {
    expect(validateSpanishNif('12345678A')).not.toBeNull();
  });
  it('longitud incorrecta (7 dígitos) → error de formato', () => {
    expect(validateSpanishNif('1234567Z')).not.toBeNull();
  });
});

describe('validateSpanishNif — NIE', () => {
  it('X1234567L válido', () => {
    // X→0: 01234567 % 23 = 19 → L
    expect(validateSpanishNif('X1234567L')).toBeNull();
  });
  it('Y0000000Z válido', () => {
    // Y→1: 10000000 % 23 = ?
    // 10000000 / 23 = 434782.6... → 23×434782 = 9999986 → 10000000-9999986 = 14 → Z
    expect(validateSpanishNif('Y0000000Z')).toBeNull();
  });
  it('letra de control incorrecta → error', () => {
    expect(validateSpanishNif('X1234567A')).not.toBeNull();
  });
});

describe('validateSpanishNif — CIF', () => {
  it('B12345674 válido (control dígito)', () => {
    // sum = 2+2+6+4+1+6+5 = 26 → control = (10-6)%10 = 4 → '4' o 'D'
    expect(validateSpanishNif('B12345674')).toBeNull();
  });
  it('B1234567D válido (control letra)', () => {
    // mismo CIF, control letra 'D' = CIF_CHECK[4]
    expect(validateSpanishNif('B1234567D')).toBeNull();
  });
  it('A58818501 válido (ejemplo AEAT)', () => {
    expect(validateSpanishNif('A58818501')).toBeNull();
  });
  it('dígito de control incorrecto → error', () => {
    expect(validateSpanishNif('B12345679')).not.toBeNull();
  });
});

describe('validateSpanishNif — formatos no reconocidos', () => {
  it('texto aleatorio → error', () => {
    expect(validateSpanishNif('INVALIDO')).not.toBeNull();
  });
  it('solo números sin letra → error', () => {
    expect(validateSpanishNif('12345678')).not.toBeNull();
  });
  it('demasiado corto → error', () => {
    expect(validateSpanishNif('123')).not.toBeNull();
  });
});
