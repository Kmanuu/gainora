import { describe, it, expect } from 'vitest';
import { buildPdfBlocks, visibleBlocks, type InvoiceContext } from './conditionalPdfBlocks';

function ctx(overrides: Partial<InvoiceContext> = {}): InvoiceContext {
  return {
    netAmount: 1000,
    vatAmount: 210,
    vatRate: 21,
    irpfRate: 15,
    irpfAmount: 150,
    surchargeAmount: 0,
    clientTaxRegime: 'NATIONAL',
    clientHasSurcharge: false,
    totalAmount: 1060,
    concept: 'Servicios profesionales',
    ...overrides,
  };
}

describe('buildPdfBlocks — visibilidad condicional', () => {
  it('IVA visible para cliente nacional con vatRate>0', () => {
    const r = buildPdfBlocks(ctx());
    const vat = r.find((b) => b.kind === 'vat-line');
    expect(vat?.visible).toBe(true);
  });

  it('IVA NO visible si cliente EU_INTRA', () => {
    const r = buildPdfBlocks(ctx({ clientTaxRegime: 'EU_INTRA' }));
    const vat = r.find((b) => b.kind === 'vat-line');
    expect(vat?.visible).toBe(false);
  });

  it('IVA NO visible si vatRate=0', () => {
    const r = buildPdfBlocks(ctx({ vatRate: 0, vatAmount: 0 }));
    const vat = r.find((b) => b.kind === 'vat-line');
    expect(vat?.visible).toBe(false);
  });

  it('nota intracom visible solo si EU_INTRA', () => {
    const eu = buildPdfBlocks(ctx({ clientTaxRegime: 'EU_INTRA' }));
    expect(eu.find((b) => b.kind === 'legal-note-intracom')?.visible).toBe(true);
    const nat = buildPdfBlocks(ctx({ clientTaxRegime: 'NATIONAL' }));
    expect(nat.find((b) => b.kind === 'legal-note-intracom')?.visible).toBe(false);
  });

  it('nota intracom cita Art. 25 LIVA', () => {
    const r = buildPdfBlocks(ctx({ clientTaxRegime: 'EU_INTRA' }));
    const note = r.find((b) => b.kind === 'legal-note-intracom');
    expect(note?.data.text).toContain('Art. 25');
  });

  it('nota export visible solo si NON_EU', () => {
    const r = buildPdfBlocks(ctx({ clientTaxRegime: 'NON_EU' }));
    const note = r.find((b) => b.kind === 'legal-note-export');
    expect(note?.visible).toBe(true);
    expect(note?.data.text).toContain('Art. 21');
  });

  it('nota IVA exento visible si vatRate=0 con cliente nacional', () => {
    const r = buildPdfBlocks(ctx({ vatRate: 0, vatAmount: 0, clientTaxRegime: 'NATIONAL' }));
    const note = r.find((b) => b.kind === 'legal-note-iva-exempt');
    expect(note?.visible).toBe(true);
  });

  it('línea IRPF visible solo si irpfRate>0', () => {
    const withIrpf = buildPdfBlocks(ctx({ irpfRate: 15 }));
    expect(withIrpf.find((b) => b.kind === 'irpf-line')?.visible).toBe(true);
    const noIrpf = buildPdfBlocks(ctx({ irpfRate: 0, irpfAmount: 0 }));
    expect(noIrpf.find((b) => b.kind === 'irpf-line')?.visible).toBe(false);
  });

  it('línea recargo equivalencia visible solo si cliente la tiene', () => {
    const withSurcharge = buildPdfBlocks(ctx({ clientHasSurcharge: true, surchargeAmount: 52 }));
    expect(withSurcharge.find((b) => b.kind === 'surcharge-line')?.visible).toBe(true);
    const without = buildPdfBlocks(ctx({ clientHasSurcharge: false }));
    expect(without.find((b) => b.kind === 'surcharge-line')?.visible).toBe(false);
  });

  it('nota recargo equiv visible si cliente la tiene', () => {
    const r = buildPdfBlocks(ctx({ clientHasSurcharge: true }));
    const note = r.find((b) => b.kind === 'legal-note-recargo-equiv');
    expect(note?.visible).toBe(true);
    expect(note?.data.text).toContain('Art. 161');
  });

  it('cabecera, emisor, cliente, concepto, subtotal, total SIEMPRE visibles', () => {
    const r = buildPdfBlocks(ctx());
    for (const kind of [
      'header',
      'emisor-info',
      'cliente-info',
      'concept-table',
      'subtotal',
      'total',
    ] as const) {
      const b = r.find((x) => x.kind === kind);
      expect(b?.visible).toBe(true);
    }
  });

  it('cada bloque condicional tiene reason explicativa', () => {
    const r = buildPdfBlocks(ctx({ clientTaxRegime: 'EU_INTRA' }));
    const vat = r.find((b) => b.kind === 'vat-line');
    expect(vat?.reason).toBeTruthy();
    const intra = r.find((b) => b.kind === 'legal-note-intracom');
    expect(intra?.reason).toBeTruthy();
  });
});

describe('visibleBlocks', () => {
  it('filtra solo los visibles', () => {
    const r = buildPdfBlocks(ctx({ irpfRate: 0, irpfAmount: 0 }));
    const v = visibleBlocks(r);
    expect(v.find((b) => b.kind === 'irpf-line')).toBeUndefined();
    expect(v.find((b) => b.kind === 'total')).toBeTruthy();
  });
});
