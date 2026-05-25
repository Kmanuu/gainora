import { describe, it, expect } from 'vitest';
import {
  previewInvoiceImpact,
  type CurrentFiscalState,
  type InvoiceProposal,
} from './invoiceImpactPreview';

const STATE: CurrentFiscalState = {
  current303AmountQ: 1000,
  current130AmountYTD: 500,
  currentYearGrossIncome: 20000,
  currentYearDeductibleExpenses: 6000,
};

const INVOICE: InvoiceProposal = {
  netAmount: 1000,
  vatRate: 21,
  irpfRate: 15,
  surchargeRate: 0,
  quarter: 2,
  year: 2026,
};

describe('previewInvoiceImpact', () => {
  it('suma IVA al 303 del Q', () => {
    const r = previewInvoiceImpact(STATE, INVOICE);
    expect(r.delta303Q).toBe(210);
    expect(r.new303AmountQ).toBe(1210);
  });

  it('IRPF retenido aparece como descuento del 130', () => {
    const r = previewInvoiceImpact(STATE, INVOICE);
    // 130 sube 200 (20% de 1000) menos 150 retención = 50
    expect(r.delta130YTD).toBe(50);
  });

  it('margen anual sube con factura nueva', () => {
    const r = previewInvoiceImpact(STATE, INVOICE);
    expect(r.marginDeltaPct).toBeGreaterThan(0);
  });

  it('factura simplificada 0% IVA no sube 303', () => {
    const r = previewInvoiceImpact(STATE, {
      ...INVOICE,
      vatRate: 0,
    });
    expect(r.delta303Q).toBe(0);
  });

  it('recargo equivalencia se suma al 303', () => {
    const r = previewInvoiceImpact(STATE, {
      ...INVOICE,
      surchargeRate: 5.2,
    });
    // 210 + 52 = 262
    expect(r.delta303Q).toBe(262);
  });

  it('humanMessages mencionan Q', () => {
    const r = previewInvoiceImpact(STATE, INVOICE);
    expect(r.humanMessages.some((m) => m.includes('Q2'))).toBe(true);
  });

  it('humanMessages explica retención al cliente', () => {
    const r = previewInvoiceImpact(STATE, INVOICE);
    expect(r.humanMessages.some((m) => m.includes('retendrá'))).toBe(true);
  });

  it('humanMessages dice si margen sube', () => {
    const r = previewInvoiceImpact(STATE, INVOICE);
    expect(r.humanMessages.some((m) => m.includes('sube'))).toBe(true);
  });

  it('factura muy grande (>10k) sin reservas en band ámbar', () => {
    const big: InvoiceProposal = {
      ...INVOICE,
      netAmount: 12000,
    };
    const r = previewInvoiceImpact(STATE, big);
    expect(r.band).toBe('ámbar');
  });

  it('factura pequeña → band verde', () => {
    const r = previewInvoiceImpact(STATE, INVOICE);
    expect(r.band).toBe('verde');
  });

  it('irpfRate 0% (cliente no es empresa) → IRPF 0', () => {
    const r = previewInvoiceImpact(STATE, { ...INVOICE, irpfRate: 0 });
    expect(r.humanMessages.find((m) => m.includes('retendrá'))).toBeUndefined();
  });

  it('redondeo a 2 decimales', () => {
    const r = previewInvoiceImpact(STATE, { ...INVOICE, netAmount: 333.33 });
    expect(r.delta303Q.toString()).toMatch(/^\d+(\.\d{1,2})?$/);
  });

  it('si currentYearGrossIncome = 0, no falla', () => {
    const r = previewInvoiceImpact(
      { ...STATE, currentYearGrossIncome: 0, currentYearDeductibleExpenses: 0 },
      INVOICE,
    );
    expect(r.newMarginPctYTD).toBeGreaterThanOrEqual(0);
  });
});
