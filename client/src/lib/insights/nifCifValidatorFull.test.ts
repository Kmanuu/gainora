import { describe, it, expect } from 'vitest';
import { validateNif, validateNifBatch } from './nifCifValidatorFull';

// Tests para la copia client-side del validador NIF/NIE/CIF.
// El algoritmo de checksum es idéntico al del server; estos tests
// garantizan que la copia no diverge con el tiempo.

describe('validateNif — NIF persona física', () => {
  it('00000000T es válido (0 mod 23 = 0 → T)', () => {
    const r = validateNif('00000000T');
    expect(r.isValid).toBe(true);
    expect(r.type).toBe('NIF');
  });

  it('12345678Z es válido', () => {
    const r = validateNif('12345678Z');
    expect(r.isValid).toBe(true);
    expect(r.type).toBe('NIF');
  });

  it('12345678A es inválido — letra esperada Z', () => {
    const r = validateNif('12345678A');
    expect(r.isValid).toBe(false);
    expect(r.expectedLetter).toBe('Z');
    expect(r.providedLetter).toBe('A');
  });

  it('limpia puntos, guiones y espacios antes de validar', () => {
    const r = validateNif('12.345.678-Z');
    expect(r.cleaned).toBe('12345678Z');
    expect(r.isValid).toBe(true);
  });

  it('campo raw conserva el original sin limpiar', () => {
    const raw = '12.345.678-Z';
    const r = validateNif(raw);
    expect(r.raw).toBe(raw);
  });
});

describe('validateNif — NIE extranjero', () => {
  it('X0000000T es válido (prefijo X → 0, 0 mod 23 = 0 → T)', () => {
    const r = validateNif('X0000000T');
    expect(r.isValid).toBe(true);
    expect(r.type).toBe('NIE');
  });

  it('Y0000000Z es válido (prefijo Y → 1, 10000000 mod 23 = 14 → Z)', () => {
    const r = validateNif('Y0000000Z');
    expect(r.isValid).toBe(true);
    expect(r.type).toBe('NIE');
  });

  it('Z0000000M es válido (prefijo Z → 2, 20000000 mod 23 = 5 → M)', () => {
    const r = validateNif('Z0000000M');
    expect(r.isValid).toBe(true);
    expect(r.type).toBe('NIE');
  });

  it('NIE con letra incorrecta → inválido', () => {
    const r = validateNif('X0000000A');
    expect(r.isValid).toBe(false);
    expect(r.type).toBe('NIE');
  });
});

describe('validateNif — CIF personas jurídicas', () => {
  it('B12345674 (SL) es válido — B requiere dígito control', () => {
    // B + 1234567 → sumOdd=14, sumEven=12, total=26 → controlDigit=4
    const r = validateNif('B12345674');
    expect(r.isValid).toBe(true);
    expect(r.type).toBe('CIF');
    expect(r.organizationType).toBe('SL');
  });

  it('A12345674 reconoce organizationType SA', () => {
    const r = validateNif('A12345674');
    expect(r.type).toBe('CIF');
    expect(r.organizationType).toBe('SA');
  });

  it('B12345670 es inválido — dígito control erróneo', () => {
    const r = validateNif('B12345670');
    expect(r.isValid).toBe(false);
  });

  it('P12345674 (requiere letra) no acepta dígito → inválido', () => {
    // P requiere letra de control, '4' es dígito → inválido
    const r = validateNif('P12345674');
    expect(r.isValid).toBe(false);
  });

  it('P1234567D acepta la letra de control correcta', () => {
    // Para P + 1234567, controlDigit=4, controlLetter = JABCDEFGHI[4] = 'D'
    // P requiere letra → 'D' es la respuesta correcta
    const r = validateNif('P1234567D');
    expect(r.isValid).toBe(true);
    expect(r.type).toBe('CIF');
  });

  it('G12345674 (Asociación) con dígito control válido → isValid true', () => {
    // G no requiere dígito ni letra exclusivamente → acepta ambos; controlDigit=4
    const r = validateNif('G12345674');
    expect(r.isValid).toBe(true);
    expect(r.type).toBe('CIF');
    expect(r.organizationType).toBe('ASOCIACION');
  });
});

describe('validateNif — inválido / edge cases', () => {
  it('string vacío → INVALID', () => {
    const r = validateNif('');
    expect(r.type).toBe('INVALID');
    expect(r.isValid).toBe(false);
  });

  it('texto aleatorio → INVALID', () => {
    const r = validateNif('asdf1234');
    expect(r.isValid).toBe(false);
    expect(r.type).toBe('INVALID');
  });

  it('solo dígitos sin letra → INVALID', () => {
    expect(validateNif('123456789').type).toBe('INVALID');
  });

  it('demasiado corto → INVALID', () => {
    expect(validateNif('1234T').type).toBe('INVALID');
  });
});

describe('validateNifBatch', () => {
  it('cuenta válidos e inválidos correctamente', () => {
    const r = validateNifBatch(['00000000T', '12345678A', 'B12345674', 'basura']);
    expect(r.total).toBe(4);
    expect(r.valid).toBe(2);
    expect(r.invalid).toBe(2);
  });

  it('array vacío → total 0', () => {
    const r = validateNifBatch([]);
    expect(r.total).toBe(0);
    expect(r.valid).toBe(0);
    expect(r.invalid).toBe(0);
    expect(r.results).toHaveLength(0);
  });

  it('todos válidos', () => {
    const r = validateNifBatch(['00000000T', '12345678Z']);
    expect(r.valid).toBe(2);
    expect(r.invalid).toBe(0);
  });

  it('todos inválidos', () => {
    const r = validateNifBatch(['AAAA', '99999999Z']);
    expect(r.invalid).toBe(2);
    expect(r.valid).toBe(0);
  });
});
