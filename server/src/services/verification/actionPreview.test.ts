import { describe, it, expect } from 'vitest';
import { previewAction } from './actionPreview';

describe('previewAction — void invoice', () => {
  it('lista efectos críticos', () => {
    const r = previewAction({
      kind: 'void-invoice',
      invoiceLabel: 'A-2026-0042',
      invoiceTotal: 1200,
      invoiceQuarter: 1,
      invoiceYear: 2026,
      currentTaxSummaryAmount: 5000,
      hasVerifactuSubmitted: true,
      rectificationReason: 'MATERIAL_ERROR',
    });
    expect(r.severity).toBe('critical');
    expect(r.effects.some((e) => e.kind === 'document-generation')).toBe(true);
    expect(r.effects.some((e) => e.kind === 'tax-impact')).toBe(true);
  });

  it('cita Q correcto en mensaje', () => {
    const r = previewAction({
      kind: 'void-invoice',
      invoiceLabel: 'A-0001',
      invoiceTotal: 100,
      invoiceQuarter: 1,
      invoiceYear: 2026,
      currentTaxSummaryAmount: 0,
      hasVerifactuSubmitted: false,
      rectificationReason: 'MATERIAL_ERROR',
    });
    expect(r.effects.find((e) => e.kind === 'tax-impact')!.description).toContain('Q1');
    expect(r.effects.find((e) => e.kind === 'tax-impact')!.description).toContain('2026');
  });

  it('avisa de Verifactu si está enviada', () => {
    const r = previewAction({
      kind: 'void-invoice',
      invoiceLabel: 'A-0001',
      invoiceTotal: 100,
      invoiceQuarter: 1,
      invoiceYear: 2026,
      currentTaxSummaryAmount: 0,
      hasVerifactuSubmitted: true,
      rectificationReason: 'MATERIAL_ERROR',
    });
    expect(r.effects.some((e) => e.description.includes('Verifactu'))).toBe(true);
  });
});

describe('previewAction — delete client', () => {
  it('bloquea si tiene facturas o proyectos', () => {
    const r = previewAction({
      kind: 'delete-client',
      clientName: 'Pedro',
      invoiceCount: 5,
      projectCount: 0,
      outstandingInvoicesAmount: 1000,
    });
    expect(r.summary).toContain('BLOQUEADO');
    expect(r.confirmLabel).toBe('Cerrar');
  });

  it('permite eliminar si está vacío', () => {
    const r = previewAction({
      kind: 'delete-client',
      clientName: 'Pedro',
      invoiceCount: 0,
      projectCount: 0,
      outstandingInvoicesAmount: 0,
    });
    expect(r.confirmLabel).toBe('Eliminar cliente');
  });
});

describe('previewAction — void contract', () => {
  it('cita ref del contrato y monthly amount', () => {
    const r = previewAction({
      kind: 'void-contract',
      contractRef: 'CTR-001',
      monthlyAmount: 500,
      pendingPayments: 2,
    });
    expect(r.summary).toContain('CTR-001');
    expect(r.effects.find((e) => e.kind === 'tax-impact')!.description).toContain('500');
  });

  it('avisa de pagos pendientes si los hay', () => {
    const r = previewAction({
      kind: 'void-contract',
      contractRef: 'X',
      monthlyAmount: 100,
      pendingPayments: 3,
    });
    expect(r.effects.some((e) => e.description.includes('3 cobros'))).toBe(true);
  });
});

describe('previewAction — change IRPF', () => {
  it('cita % antiguo y nuevo', () => {
    const r = previewAction({
      kind: 'change-irpf-rate',
      currentRate: 0.07,
      newRate: 0.15,
      affectsRetroactively: false,
    });
    expect(r.summary).toContain('7%');
    expect(r.summary).toContain('15%');
  });

  it('avisa que las facturas ya emitidas NO cambian', () => {
    const r = previewAction({
      kind: 'change-irpf-rate',
      currentRate: 0.07,
      newRate: 0.15,
      affectsRetroactively: true,
    });
    expect(r.effects.some((e) => e.description.toLowerCase().includes('emitidas'))).toBe(true);
  });
});

describe('previewAction — change tax criterion', () => {
  it('mismo criterio → no-op', () => {
    const r = previewAction({
      kind: 'change-tax-criterion',
      current: 'ACCRUAL',
      desired: 'ACCRUAL',
      currentYearAlreadyFiled: false,
    });
    expect(r.severity).toBe('info');
    expect(r.effects).toEqual([]);
  });

  it('cambio a CASH menciona "cuando cobres"', () => {
    const r = previewAction({
      kind: 'change-tax-criterion',
      current: 'ACCRUAL',
      desired: 'CASH',
      currentYearAlreadyFiled: false,
    });
    expect(r.effects.find((e) => e.kind === 'tax-impact')!.description).toContain('cuando cobres');
  });

  it('si ya hay trimestre presentado, avisa con warning', () => {
    const r = previewAction({
      kind: 'change-tax-criterion',
      current: 'ACCRUAL',
      desired: 'CASH',
      currentYearAlreadyFiled: true,
    });
    expect(r.severity).toBe('critical');
    expect(r.effects.some((e) => e.description.includes('COMPLEJO'))).toBe(true);
  });
});
