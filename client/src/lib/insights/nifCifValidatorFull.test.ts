import { describe, it, expect } from 'vitest';
import { validateNif, validateNifBatch } from './nifCifValidatorFull';

// ============================================================================
// validateNif — NIF persona física (8 dígitos + letra checksum mod 23)
// Tabla: 'TRWAGMYFPDXBNJZSQVHLCKE'
// ============================================================================

describe('validateNif — NIF persona física', () => {
  it('00000000T válido (0 mod 23 → T)', () => {
    const r = validateNif('00000000T');
    expect(r.isValid).toBe(true);
    expect(r.type).toBe('NIF');
    expect(r.cleaned).toBe('00000000T');
  });

  it('12345678Z válido (12345678 mod 23 = 14 → Z)', () => {
    const r = validateNif('12345678Z');
    expect(r.isValid).toBe(true);
    expect(r.type).toBe('NIF');
  });

  it('12345678A inválido: letra errónea', () => {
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

  it('normaliza a mayúsculas', () => {
    const r = validateNif('12345678z');
    expect(r.cleaned).toBe('12345678Z');
    expect(r.isValid).toBe(true);
  });

  it('raw preservado como lo recibió', () => {
    const r = validateNif('12.345.678-Z');
    expect(r.raw).toBe('12.345.678-Z');
  });
});

// ============================================================================
// validateNif — NIE (X/Y/Z + 7 dígitos + letra checksum)
// Prefijo X→0, Y→1, Z→2 antes del mod 23
// ============================================================================

describe('validateNif — NIE extranjero', () => {
  it('X0000000T válido (0*10^7+0 mod 23 = 0 → T)', () => {
    const r = validateNif('X0000000T');
    expect(r.isValid).toBe(true);
    expect(r.type).toBe('NIE');
  });

  it('Y0000000Z válido (10000000 mod 23 = 14 → Z)', () => {
    const r = validateNif('Y0000000Z');
    expect(r.isValid).toBe(true);
    expect(r.type).toBe('NIE');
  });

  it('Z0000002F válido (20000002 mod 23 = 7 → F)', () => {
    const r = validateNif('Z0000002F');
    expect(r.isValid).toBe(true);
    expect(r.type).toBe('NIE');
  });

  it('X0000000A inválido: letra errónea', () => {
    const r = validateNif('X0000000A');
    expect(r.isValid).toBe(false);
    expect(r.type).toBe('NIE');
    expect(r.expectedLetter).toBe('T');
  });
});

// ============================================================================
// validateNif — CIF empresa
// Checksum AEAT: sum posiciones pares + sum dobles posiciones impares
// Resultado: controlDigit = (10 - total%10)%10, controlLetter = 'JABCDEFGHI'[controlDigit]
//
// Para B/A + '1234567': sumOdd=14, sumEven=12, total=26, controlDigit=4, controlLetter='D'
// ============================================================================

describe('validateNif — CIF empresa', () => {
  it('B12345674 válido (SL, requiere dígito 4)', () => {
    const r = validateNif('B12345674');
    expect(r.isValid).toBe(true);
    expect(r.type).toBe('CIF');
    expect(r.organizationType).toBe('SL');
  });

  it('A12345674 válido → SA', () => {
    const r = validateNif('A12345674');
    expect(r.isValid).toBe(true);
    expect(r.organizationType).toBe('SA');
  });

  it('B12345670 inválido: control erróneo', () => {
    const r = validateNif('B12345670');
    expect(r.isValid).toBe(false);
    expect(r.type).toBe('CIF');
  });

  it('P12345674 inválido: P requiere letra, no dígito', () => {
    const r = validateNif('P12345674');
    expect(r.isValid).toBe(false);
  });

  it('P1234567D válido: P acepta letra D (controlLetter para controlDigit 4)', () => {
    const r = validateNif('P1234567D');
    expect(r.isValid).toBe(true);
    expect(r.organizationType).toBe('OTRA');
  });

  it('G12345674 válido: G acepta dígito O letra', () => {
    const r = validateNif('G12345674');
    expect(r.isValid).toBe(true);
    expect(r.organizationType).toBe('ASOCIACION');
  });

  it('G1234567D válido: G acepta la letra de control equivalente', () => {
    const r = validateNif('G1234567D');
    expect(r.isValid).toBe(true);
    expect(r.organizationType).toBe('ASOCIACION');
  });

  it('F12345674 → organizationType COOPERATIVA', () => {
    const r = validateNif('F12345674');
    expect(r.type).toBe('CIF');
    expect(r.organizationType).toBe('COOPERATIVA');
  });

  it('W12345674 → organizationType ESPANOLA_PERMANENTE', () => {
    // W requiere letra. controlDigit=4, controlLetter='D'. '4' no es letra → inválido.
    // Para testear el tipo correcto sin validez, usamos la letra correcta.
    const r = validateNif('W1234567D');
    expect(r.organizationType).toBe('ESPANOLA_PERMANENTE');
  });
});

// ============================================================================
// validateNif — tipos INVALID
// ============================================================================

describe('validateNif — INVALID', () => {
  it('string vacío → INVALID', () => {
    const r = validateNif('');
    expect(r.type).toBe('INVALID');
    expect(r.isValid).toBe(false);
  });

  it('texto sin formato → INVALID', () => {
    const r = validateNif('asdf');
    expect(r.type).toBe('INVALID');
    expect(r.isValid).toBe(false);
  });

  it('solo 8 dígitos sin letra → INVALID', () => {
    expect(validateNif('12345678').type).toBe('INVALID');
  });

  it('formato EU VAT no español → INVALID', () => {
    expect(validateNif('FR12345678901').type).toBe('INVALID');
  });
});

// ============================================================================
// validateNifBatch
// ============================================================================

describe('validateNifBatch', () => {
  it('cuenta válidos e inválidos', () => {
    const r = validateNifBatch(['00000000T', '12345678A', 'B12345674', 'basura']);
    expect(r.total).toBe(4);
    expect(r.valid).toBe(2);
    expect(r.invalid).toBe(2);
  });

  it('lista vacía devuelve 0 en todo', () => {
    const r = validateNifBatch([]);
    expect(r.total).toBe(0);
    expect(r.valid).toBe(0);
    expect(r.invalid).toBe(0);
    expect(r.results).toHaveLength(0);
  });

  it('results contiene el detalle de cada entrada', () => {
    const r = validateNifBatch(['00000000T', 'XXXX']);
    expect(r.results[0]?.isValid).toBe(true);
    expect(r.results[1]?.isValid).toBe(false);
  });
});
