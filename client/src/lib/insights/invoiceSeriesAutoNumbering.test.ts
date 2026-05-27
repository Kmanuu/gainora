import { describe, it, expect } from 'vitest';
import { auditSeries, parseInvoiceNumber, formatNumber } from './invoiceSeriesAutoNumbering';

describe('numeración (client copy)', () => {
  it('detecta gap', () => {
    const r = auditSeries(['2026/001', '2026/003'], 2026);
    expect(r.gaps).toEqual([2]);
    expect(r.ok).toBe(false);
  });
  it('parse y format roundtrip', () => {
    const r = parseInvoiceNumber('2026/042')!;
    expect(formatNumber(r.year, r.number)).toBe('2026/042');
  });
});
