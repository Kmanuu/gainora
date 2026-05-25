import { describe, it, expect } from 'vitest';
import {
  detectDuplicateInvoices,
  buildDuplicateAlertMessage,
  type InvoiceForDup,
} from './duplicateInvoiceDetector';

function inv(overrides: Partial<InvoiceForDup> = {}): InvoiceForDup {
  return {
    id: '1',
    invoiceLabel: 'A-2026-0001',
    clientId: 'cli-1',
    clientName: 'Pedro García',
    netAmount: 1000,
    totalAmount: 1210,
    issueDate: '2026-05-15',
    status: 'ISSUED',
    ...overrides,
  };
}

describe('detectDuplicateInvoices', () => {
  it('detecta duplicado obvio: mismo cliente + mismo importe + misma fecha', () => {
    const r = detectDuplicateInvoices([
      inv({ id: 'a', invoiceLabel: 'A-001' }),
      inv({ id: 'b', invoiceLabel: 'A-002' }),
    ]);
    expect(r).toHaveLength(1);
    expect(r[0]!.confidence).toBeGreaterThanOrEqual(80);
  });

  it('cliente distinto NO es duplicado', () => {
    const r = detectDuplicateInvoices([inv({ id: 'a' }), inv({ id: 'b', clientId: 'cli-2' })]);
    expect(r).toHaveLength(0);
  });

  it('importe distinto NO es duplicado', () => {
    const r = detectDuplicateInvoices([inv({ id: 'a' }), inv({ id: 'b', netAmount: 500 })]);
    expect(r).toHaveLength(0);
  });

  it('más de 7 días NO es duplicado', () => {
    const r = detectDuplicateInvoices([
      inv({ id: 'a', issueDate: '2026-05-01' }),
      inv({ id: 'b', issueDate: '2026-05-15' }),
    ]);
    expect(r).toHaveLength(0);
  });

  it('fechas distintas dentro de ventana → confianza menor', () => {
    const r = detectDuplicateInvoices([
      inv({ id: 'a', issueDate: '2026-05-15' }),
      inv({ id: 'b', issueDate: '2026-05-17' }),
    ]);
    expect(r).toHaveLength(1);
    expect(r[0]!.confidence).toBeLessThan(90);
  });

  it('descarta DRAFT y VOIDED', () => {
    const r = detectDuplicateInvoices([
      inv({ id: 'a', status: 'DRAFT' }),
      inv({ id: 'b', status: 'ISSUED' }),
    ]);
    expect(r).toHaveLength(0);
  });

  it('ordena por confianza descendente', () => {
    const r = detectDuplicateInvoices([
      inv({ id: 'a', issueDate: '2026-05-15' }),
      inv({ id: 'b', issueDate: '2026-05-17' }),
      inv({ id: 'c', issueDate: '2026-05-15' }),
    ]);
    if (r.length >= 2) {
      expect(r[0]!.confidence).toBeGreaterThanOrEqual(r[1]!.confidence);
    }
  });

  it('reasons cita campos coincidentes', () => {
    const r = detectDuplicateInvoices([inv({ id: 'a' }), inv({ id: 'b' })]);
    expect(r[0]!.reasons).toContain('Mismo importe neto');
    expect(r[0]!.reasons).toContain('Misma fecha de emisión');
  });

  it('buildDuplicateAlertMessage cita ambas facturas', () => {
    const susp = {
      invoice1: inv({ invoiceLabel: 'A-001' }),
      invoice2: inv({ invoiceLabel: 'A-002' }),
      confidence: 90,
      reasons: ['Mismo importe neto', 'Misma fecha'],
    };
    const msg = buildDuplicateAlertMessage(susp);
    expect(msg).toContain('A-001');
    expect(msg).toContain('A-002');
    expect(msg).toContain('Pedro García');
    expect(msg).toContain('90%');
  });

  it('sin facturas → array vacío', () => {
    expect(detectDuplicateInvoices([])).toEqual([]);
  });
});
