import { describe, it, expect } from 'vitest';
import { convertQuoteToInvoice, type QuoteInput } from './quoteToInvoice.js';

const baseQuote: QuoteInput = {
  id: 'q1',
  quoteNumber: 'P-2026/005',
  createdAt: '2026-05-01',
  acceptedAt: '2026-05-15',
  clientId: 'c1',
  clientName: 'Acme S.L.',
  clientNif: 'B12345678',
  lines: [
    { description: 'Consultoría', quantity: 10, unitPrice: 100, vatRate: 21 },
    { description: 'Setup inicial', quantity: 1, unitPrice: 500, vatRate: 21 },
  ],
};

describe('convertQuoteToInvoice', () => {
  it('totales correctos sin anticipo', () => {
    const r = convertQuoteToInvoice(baseQuote, { today: '2026-05-25' });
    expect(r.totalBase).toBe(1500);
    expect(r.totalVat).toBe(315);
    expect(r.totalGross).toBe(1815);
    expect(r.netAmountDue).toBe(1815);
  });

  it('aplica anticipo', () => {
    const r = convertQuoteToInvoice({ ...baseQuote, prepayment: 500 }, { today: '2026-05-25' });
    expect(r.prepaymentApplied).toBe(500);
    expect(r.netAmountDue).toBe(1315);
  });

  it('netAmountDue nunca <0', () => {
    const r = convertQuoteToInvoice({ ...baseQuote, prepayment: 5000 }, { today: '2026-05-25' });
    expect(r.netAmountDue).toBe(0);
  });

  it('dueDate = issueDate + payment terms', () => {
    const r = convertQuoteToInvoice(
      { ...baseQuote, paymentTermsDays: 60 },
      { today: '2026-05-25' },
    );
    expect(r.dueDate).toBe('2026-07-24');
  });

  it('paymentTermsDays default 30', () => {
    const r = convertQuoteToInvoice(baseQuote, { today: '2026-05-25' });
    expect(r.dueDate).toBe('2026-06-24');
  });

  it('derivedFromQuoteId trackeado', () => {
    const r = convertQuoteToInvoice(baseQuote, { today: '2026-05-25' });
    expect(r.derivedFromQuoteId).toBe('q1');
  });

  it('descuento por línea aplica', () => {
    const r = convertQuoteToInvoice(
      {
        ...baseQuote,
        lines: [
          { description: 'X', quantity: 10, unitPrice: 100, vatRate: 21, discountPercent: 10 },
        ],
      },
      { today: '2026-05-25' },
    );
    expect(r.totalBase).toBe(900);
    expect(r.totalVat).toBe(189);
  });

  it('cada línea trae lineTotal y lineVat', () => {
    const r = convertQuoteToInvoice(baseQuote, { today: '2026-05-25' });
    expect(r.lines[0]!.lineTotal).toBe(1000);
    expect(r.lines[0]!.lineVat).toBe(210);
    expect(r.lines[1]!.lineTotal).toBe(500);
    expect(r.lines[1]!.lineVat).toBe(105);
  });

  it('notes se mantienen', () => {
    const r = convertQuoteToInvoice(
      { ...baseQuote, notes: 'IBAN para transferencia' },
      { today: '2026-05-25' },
    );
    expect(r.notes).toBe('IBAN para transferencia');
  });
});
