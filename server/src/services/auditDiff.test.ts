import { describe, it, expect } from 'vitest';
import { computeDiff, countChangedKeys, isSensitiveKey } from './auditDiff';

describe('isSensitiveKey', () => {
  it('detecta keys exactas redactadas', () => {
    expect(isSensitiveKey('passwordHash')).toBe(true);
    expect(isSensitiveKey('taxId')).toBe(true);
    expect(isSensitiveKey('iban')).toBe(true);
  });

  it('detecta por sufijo', () => {
    expect(isSensitiveKey('apiSecret')).toBe(true);
    expect(isSensitiveKey('refreshToken')).toBe(true);
    expect(isSensitiveKey('tax_id_encrypted')).toBe(true);
  });

  it('rechaza keys normales', () => {
    expect(isSensitiveKey('name')).toBe(false);
    expect(isSensitiveKey('email')).toBe(false);
    expect(isSensitiveKey('amount')).toBe(false);
  });
});

describe('computeDiff', () => {
  it('devuelve diff vacío si nada cambia', () => {
    expect(computeDiff({ a: 1, b: 'x' }, { a: 1, b: 'x' })).toEqual({});
  });

  it('detecta key changed', () => {
    expect(computeDiff({ status: 'DRAFT' }, { status: 'ISSUED' })).toEqual({
      status: { type: 'changed', before: 'DRAFT', after: 'ISSUED' },
    });
  });

  it('detecta key added', () => {
    expect(computeDiff({ a: 1 }, { a: 1, notes: 'ok' })).toEqual({
      notes: { type: 'added', after: 'ok' },
    });
  });

  it('detecta key removed', () => {
    expect(computeDiff({ a: 1, notes: 'ok' }, { a: 1 })).toEqual({
      notes: { type: 'removed', before: 'ok' },
    });
  });

  it('redacta keys sensibles incluso cuando cambian', () => {
    const diff = computeDiff(
      { passwordHash: 'old-hash', name: 'Manuel' },
      { passwordHash: 'new-hash', name: 'Manuel' },
    );
    expect(diff).toEqual({
      passwordHash: {
        type: 'changed',
        before: '[REDACTED]',
        after: '[REDACTED]',
      },
    });
  });

  it('redacta key sensible añadida', () => {
    const diff = computeDiff({ name: 'x' }, { name: 'x', taxId: '12345678Z' });
    expect(diff.taxId).toEqual({ type: 'added', after: '[REDACTED]' });
  });

  it('ignora cambios undefined ↔ ausente (mismo significado)', () => {
    expect(computeDiff({ a: 1 }, { a: 1, b: undefined })).toEqual({});
    expect(computeDiff({ a: 1, b: undefined }, { a: 1 })).toEqual({});
  });

  it('null se considera valor presente y diferente de ausente', () => {
    expect(computeDiff({ a: 1 }, { a: 1, b: null })).toEqual({
      b: { type: 'added', after: null },
    });
  });

  it('normaliza Date a ISO antes de comparar', () => {
    const d = new Date('2026-01-01T00:00:00.000Z');
    expect(computeDiff({ when: d }, { when: new Date(d) })).toEqual({});
  });

  it('detecta cambio entre dos fechas distintas', () => {
    const diff = computeDiff({ when: new Date('2026-01-01') }, { when: new Date('2026-01-02') });
    expect(diff.when?.type).toBe('changed');
  });

  it('trata Decimal-like (objeto con toFixed) por su string', () => {
    const decBefore = { toFixed: () => '10.00', toString: () => '10.00' } as unknown;
    const decAfter = { toFixed: () => '20.00', toString: () => '20.00' } as unknown;
    const diff = computeDiff({ amount: decBefore }, { amount: decAfter });
    expect(diff.amount).toEqual({
      type: 'changed',
      before: '10.00',
      after: '20.00',
    });
  });

  it('dos decimales iguales no aparecen en diff', () => {
    const a = { toFixed: () => '10.00', toString: () => '10.00' } as unknown;
    const b = { toFixed: () => '10.00', toString: () => '10.00' } as unknown;
    expect(computeDiff({ amount: a }, { amount: b })).toEqual({});
  });

  it('acepta before/after null', () => {
    expect(computeDiff(null, { a: 1 })).toEqual({
      a: { type: 'added', after: 1 },
    });
    expect(computeDiff({ a: 1 }, null)).toEqual({
      a: { type: 'removed', before: 1 },
    });
    expect(computeDiff(null, null)).toEqual({});
  });
});

describe('countChangedKeys', () => {
  it('cuenta entradas del diff', () => {
    const diff = computeDiff({ a: 1, b: 2 }, { a: 1, b: 3, c: 'new' });
    expect(countChangedKeys(diff)).toBe(2);
  });

  it('0 si nada cambia', () => {
    expect(countChangedKeys(computeDiff({ a: 1 }, { a: 1 }))).toBe(0);
  });
});
