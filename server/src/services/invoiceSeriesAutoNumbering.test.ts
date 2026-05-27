import { describe, it, expect } from 'vitest';
import {
  formatNumber,
  parseInvoiceNumber,
  auditSeries,
  nextNumberForSeries,
  isConsecutive,
} from './invoiceSeriesAutoNumbering.js';

describe('formatNumber', () => {
  it('formato default YYYY/NNN', () => {
    expect(formatNumber(2026, 1)).toBe('2026/001');
    expect(formatNumber(2026, 42)).toBe('2026/042');
    expect(formatNumber(2026, 100)).toBe('2026/100');
  });
  it('respeta prefix y separador', () => {
    expect(formatNumber(2026, 5, { prefix: 'F-', separator: '-' })).toBe('F-2026-005');
  });
  it('digits configurable', () => {
    expect(formatNumber(2026, 5, { digits: 5 })).toBe('2026/00005');
  });
});

describe('parseInvoiceNumber', () => {
  it('parsea 2026/001', () => {
    const r = parseInvoiceNumber('2026/001');
    expect(r).not.toBeNull();
    expect(r!.year).toBe(2026);
    expect(r!.number).toBe(1);
  });

  it('parsea con prefijo R-', () => {
    const r = parseInvoiceNumber('R-2026/045', { prefix: 'R-' });
    expect(r!.year).toBe(2026);
    expect(r!.number).toBe(45);
  });

  it('null si no matchea formato', () => {
    expect(parseInvoiceNumber('invoice-abc')).toBeNull();
    expect(parseInvoiceNumber('2026-001')).toBeNull(); // separador distinto
  });

  it('formatted re-serializa', () => {
    const r = parseInvoiceNumber('2026/007')!;
    expect(r.formatted).toBe('2026/007');
  });
});

describe('auditSeries', () => {
  it('serie limpia → ok=true', () => {
    const r = auditSeries(['2026/001', '2026/002', '2026/003'], 2026);
    expect(r.ok).toBe(true);
    expect(r.gaps).toEqual([]);
    expect(r.duplicates.size).toBe(0);
    expect(r.nextNumber).toBe(4);
    expect(r.nextFormatted).toBe('2026/004');
  });

  it('detecta gap', () => {
    const r = auditSeries(['2026/001', '2026/003'], 2026);
    expect(r.gaps).toEqual([2]);
    expect(r.ok).toBe(false);
    expect(r.nextNumber).toBe(4);
  });

  it('detecta múltiples gaps', () => {
    const r = auditSeries(['2026/001', '2026/005'], 2026);
    expect(r.gaps).toEqual([2, 3, 4]);
  });

  it('detecta duplicados', () => {
    const r = auditSeries(['2026/001', '2026/001', '2026/002'], 2026);
    expect(r.duplicates.get(1)).toBe(2);
    expect(r.ok).toBe(false);
  });

  it('ignora facturas de otros años', () => {
    const r = auditSeries(['2025/100', '2026/001'], 2026);
    expect(r.numbers).toEqual([1]);
    expect(r.nextNumber).toBe(2);
  });

  it('serie vacía → nextNumber 1', () => {
    const r = auditSeries([], 2026);
    expect(r.nextNumber).toBe(1);
    expect(r.nextFormatted).toBe('2026/001');
    expect(r.ok).toBe(true);
  });

  it('ignora strings no parseables', () => {
    const r = auditSeries(['2026/001', 'invalido', '2026/002'], 2026);
    expect(r.numbers).toEqual([1, 2]);
  });

  it('series con prefix R- separadas', () => {
    const r = auditSeries(['R-2026/001', 'R-2026/002', '2026/001'], 2026, { prefix: 'R-' });
    expect(r.numbers).toEqual([1, 2]); // sólo las R-
    expect(r.nextFormatted).toBe('R-2026/003');
  });
});

describe('nextNumberForSeries', () => {
  it('devuelve próximo correlativo', () => {
    expect(nextNumberForSeries(['2026/001', '2026/002'], 2026)).toBe('2026/003');
  });
  it('serie vacía → 001', () => {
    expect(nextNumberForSeries([], 2026)).toBe('2026/001');
  });
});

describe('isConsecutive', () => {
  it('correlativos en mismo año', () => {
    expect(isConsecutive('2026/001', '2026/002')).toBe(true);
  });
  it('salto detectado', () => {
    expect(isConsecutive('2026/001', '2026/003')).toBe(false);
  });
  it('cambio de año reset 001', () => {
    expect(isConsecutive('2025/099', '2026/001')).toBe(true);
  });
  it('cambio de año pero no empieza en 001', () => {
    expect(isConsecutive('2025/099', '2026/100')).toBe(false);
  });
  it('strings inválidos → false', () => {
    expect(isConsecutive('invalid', '2026/001')).toBe(false);
  });
});
