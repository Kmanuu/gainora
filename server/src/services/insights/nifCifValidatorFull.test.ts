import { describe, it, expect } from 'vitest';
import { validateNif, validateNifBatch } from './nifCifValidatorFull.js';

describe('validateNif — NIF', () => {
  it('00000000T válido', () => {
    const r = validateNif('00000000T');
    expect(r.isValid).toBe(true);
    expect(r.type).toBe('NIF');
  });

  it('12345678Z válido', () => {
    const r = validateNif('12345678Z');
    expect(r.isValid).toBe(true);
  });

  it('12345678A inválido (letra mala)', () => {
    const r = validateNif('12345678A');
    expect(r.isValid).toBe(false);
    expect(r.expectedLetter).toBe('Z');
  });

  it('limpia espacios y guiones', () => {
    const r = validateNif('12.345.678-Z');
    expect(r.cleaned).toBe('12345678Z');
    expect(r.isValid).toBe(true);
  });
});

describe('validateNif — NIE', () => {
  it('X0000000T válido (0 mod 23 = 0 → T)', () => {
    const r = validateNif('X0000000T');
    expect(r.isValid).toBe(true);
    expect(r.type).toBe('NIE');
  });

  it('Y0000000Z válido (10000000 mod 23 = 14 → Z)', () => {
    const r = validateNif('Y0000000Z');
    expect(r.isValid).toBe(true);
    expect(r.type).toBe('NIE');
  });
});

describe('validateNif — CIF', () => {
  it('B12345678 con dígito control válido', () => {
    // B + 1234567 → dígitos
    // 1*2=2, 3*2=6, 5*2=10→1, 7*2=14→5  + 2+4+6 = 12 → sumOdd 14, sumEven 12 → total 26 → control (10-6)%10 = 4
    // controlLetter = 'JABCDEFGHI'[4] = 'E'
    // B requiere DIGITO → '4'
    const r = validateNif('B12345674');
    expect(r.type).toBe('CIF');
    expect(r.isValid).toBe(true);
    expect(r.organizationType).toBe('SL');
  });

  it('CIF con organizationType mapeado', () => {
    const r = validateNif('A12345674');
    expect(r.organizationType).toBe('SA');
  });

  it('inválido si control mal', () => {
    const r = validateNif('B12345670');
    expect(r.isValid).toBe(false);
  });

  it('CIF que requiere LETRA (P) no acepta dígito', () => {
    // P + 1234567 → control 4 / E. P requiere letra → '4' inválido
    const r = validateNif('P12345674');
    expect(r.isValid).toBe(false);
  });

  it('CIF que requiere LETRA (P) acepta letra correcta', () => {
    // Para P + 1234567, controlDigit=4, controlLetter='D' (JABCDEFGHI[4])
    const r = validateNif('P1234567D');
    expect(r.isValid).toBe(true);
  });
});

describe('validateNif — inválido', () => {
  it('string vacío → INVALID', () => {
    expect(validateNif('').type).toBe('INVALID');
  });
  it('basura → INVALID', () => {
    expect(validateNif('asdf').isValid).toBe(false);
  });
});

describe('validateNifBatch', () => {
  it('cuenta válidos/inválidos', () => {
    const r = validateNifBatch(['00000000T', '12345678A', 'B12345674', 'basura']);
    expect(r.total).toBe(4);
    expect(r.valid).toBe(2);
    expect(r.invalid).toBe(2);
  });
});
