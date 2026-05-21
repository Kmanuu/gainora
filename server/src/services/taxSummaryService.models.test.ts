// ============================================================================
// taxSummaryService.models.test.ts — Tests del Modelo 390 y Modelo 349
// ============================================================================

import { describe, it, expect } from 'vitest';
import {
  buildAnnualSummary390,
  buildModel349,
  type InvoiceInput,
  type InvoiceForModel349,
  type TaxRegime,
} from './taxSummaryService.js';

function makeInv(opts: {
  issueDate: string;
  lineNet: number;
  vatRate: number;
  taxRegime?: TaxRegime;
  irpf?: number;
  status?: InvoiceInput['status'];
}): InvoiceInput {
  const totalVat = opts.lineNet * (opts.vatRate / 100);
  return {
    status: opts.status ?? 'ISSUED',
    issueDate: new Date(opts.issueDate),
    subtotalNet: opts.lineNet,
    totalVat,
    totalIrpf: opts.irpf ?? 0,
    totalGross: opts.lineNet + totalVat - (opts.irpf ?? 0),
    lines: [
      {
        vatRate: opts.vatRate,
        lineNet: opts.lineNet,
        surchargeRate: 0,
        lineSurcharge: 0,
      },
    ],
    taxRegime: opts.taxRegime ?? 'NATIONAL',
  };
}

describe('Modelo 390 — Resumen anual IVA', () => {
  it('agrega los 4 trimestres y reconcilia con cero desviación', () => {
    const invoices = [
      makeInv({ issueDate: '2026-02-15', lineNet: 1000, vatRate: 21 }), // Q1
      makeInv({ issueDate: '2026-05-15', lineNet: 2000, vatRate: 21 }), // Q2
      makeInv({ issueDate: '2026-08-15', lineNet: 1500, vatRate: 10 }), // Q3
      makeInv({ issueDate: '2026-11-15', lineNet: 500, vatRate: 4 }), // Q4
    ];
    const r = buildAnnualSummary390({
      year: 2026,
      criterion: 'ACCRUAL',
      invoices,
      fixedCosts: [],
      variableCosts: [],
    });
    // IVA anual: 210 + 420 + 150 + 20 = 800
    expect(r.vatRepercutidoAnnual).toBe(800);
    expect(r.vatSoportadoAnnual).toBe(0);
    expect(r.netResult).toBe(800);
    // 3 tipos distintos: 21%, 10%, 4%
    expect(r.domesticByVatRate).toHaveLength(3);
    expect(r.reconciliation).toBe('ok');
    expect(r.reconciliationDelta).toBeLessThanOrEqual(1);
  });

  it('quarterlyBreakdown lista los 4 Qs en orden', () => {
    const r = buildAnnualSummary390({
      year: 2026,
      criterion: 'ACCRUAL',
      invoices: [],
      fixedCosts: [],
      variableCosts: [],
    });
    expect(r.quarterlyBreakdown.map((q) => q.quarter)).toEqual([1, 2, 3, 4]);
  });

  it('intracomunitarias suman en intraCommunity, no en domesticByVatRate', () => {
    const invoices = [
      makeInv({
        issueDate: '2026-03-15',
        lineNet: 1500,
        vatRate: 0,
        taxRegime: 'EU_INTRA',
      }),
    ];
    const r = buildAnnualSummary390({
      year: 2026,
      criterion: 'ACCRUAL',
      invoices,
      fixedCosts: [],
      variableCosts: [],
    });
    expect(r.intraCommunity.base).toBe(1500);
    expect(r.domesticByVatRate).toHaveLength(0);
  });

  it('exportaciones suman en exportNet', () => {
    const invoices = [
      makeInv({
        issueDate: '2026-06-15',
        lineNet: 3000,
        vatRate: 0,
        taxRegime: 'NON_EU',
      }),
    ];
    const r = buildAnnualSummary390({
      year: 2026,
      criterion: 'ACCRUAL',
      invoices,
      fixedCosts: [],
      variableCosts: [],
    });
    expect(r.exportNet).toBe(3000);
    expect(r.intraCommunity.base).toBe(0);
  });

  it('respeta override del 303 al cuadrar trimestres', () => {
    const invoices = [makeInv({ issueDate: '2026-02-15', lineNet: 1000, vatRate: 21 })];
    const r = buildAnnualSummary390({
      year: 2026,
      criterion: 'ACCRUAL',
      invoices,
      fixedCosts: [],
      variableCosts: [],
      taxOverridesModel303: { '2026': { '1': 100 } }, // usuario declara que pagó 100 en Q1
    });
    expect(r.quarterlyBreakdown[0].result).toBe(100);
  });

  it('detecta mismatch si hay diferencia >1€ entre trimestres y anual', () => {
    // Forzamos mismatch con override irrealista
    const invoices = [makeInv({ issueDate: '2026-02-15', lineNet: 1000, vatRate: 21 })];
    const r = buildAnnualSummary390({
      year: 2026,
      criterion: 'ACCRUAL',
      invoices,
      fixedCosts: [],
      variableCosts: [],
      taxOverridesModel303: { '2026': { '1': 999 } }, // muy distinto del cálculo real
    });
    expect(r.reconciliation).toBe('mismatch');
    expect(r.reconciliationDelta).toBeGreaterThan(1);
  });
});

describe('Modelo 349 — Operaciones intracomunitarias', () => {
  function makeEUInv(opts: {
    issueDate: string;
    lineNet: number;
    clientTaxId: string;
    clientName: string;
    status?: InvoiceInput['status'];
  }): InvoiceForModel349 {
    const base: InvoiceInput = {
      status: opts.status ?? 'ISSUED',
      issueDate: new Date(opts.issueDate),
      subtotalNet: opts.lineNet,
      totalVat: 0,
      totalIrpf: 0,
      totalGross: opts.lineNet,
      lines: [{ vatRate: 0, lineNet: opts.lineNet, surchargeRate: 0, lineSurcharge: 0 }],
      taxRegime: 'EU_INTRA' as TaxRegime,
    };
    return { ...base, clientTaxId: opts.clientTaxId, clientName: opts.clientName };
  }

  it('agrupa por clientTaxId sumando bases', () => {
    const r = buildModel349({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices: [
        makeEUInv({
          issueDate: '2026-04-10',
          lineNet: 500,
          clientTaxId: 'DE123456789',
          clientName: 'Acme GmbH',
        }),
        makeEUInv({
          issueDate: '2026-05-15',
          lineNet: 1500,
          clientTaxId: 'DE123456789',
          clientName: 'Acme GmbH',
        }),
        makeEUInv({
          issueDate: '2026-06-01',
          lineNet: 800,
          clientTaxId: 'FR987654321',
          clientName: 'Société FR',
        }),
      ],
    });
    expect(r.operations).toHaveLength(2);
    const acme = r.operations.find((op) => op.clientTaxId === 'DE123456789');
    expect(acme?.base).toBe(2000);
    expect(r.totalBase).toBe(2800);
  });

  it('excluye facturas fuera del trimestre', () => {
    const r = buildModel349({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices: [
        makeEUInv({
          issueDate: '2026-01-10', // Q1
          lineNet: 500,
          clientTaxId: 'DE111',
          clientName: 'Q1 client',
        }),
        makeEUInv({
          issueDate: '2026-05-10', // Q2
          lineNet: 700,
          clientTaxId: 'DE222',
          clientName: 'Q2 client',
        }),
      ],
    });
    expect(r.operations).toHaveLength(1);
    expect(r.operations[0].clientTaxId).toBe('DE222');
  });

  it('excluye facturas sin NIF-IVA del cliente', () => {
    const r = buildModel349({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices: [
        {
          ...makeEUInv({
            issueDate: '2026-05-10',
            lineNet: 500,
            clientTaxId: '',
            clientName: 'Sin NIF',
          }),
          clientTaxId: null,
        },
      ],
    });
    expect(r.operations).toHaveLength(0);
  });

  it('excluye facturas no-EU_INTRA aunque crucen el periodo', () => {
    const invoices: InvoiceForModel349[] = [
      {
        ...makeEUInv({
          issueDate: '2026-05-10',
          lineNet: 1000,
          clientTaxId: 'ES12345678',
          clientName: 'Cliente nacional',
        }),
        taxRegime: 'NATIONAL' as TaxRegime,
      },
    ];
    const r = buildModel349({ year: 2026, quarter: 2, criterion: 'ACCRUAL', invoices });
    expect(r.operations).toHaveLength(0);
  });

  it('CASH: prorratea por fracción cobrada en el trimestre', () => {
    const inv: InvoiceForModel349 = {
      ...makeEUInv({
        issueDate: '2026-01-15',
        lineNet: 1000,
        clientTaxId: 'DE999',
        clientName: 'EU Cash',
      }),
      transactions: [{ paidAt: new Date('2026-05-15'), amount: 500 }], // 50% cobrado en Q2
    };
    const r = buildModel349({ year: 2026, quarter: 2, criterion: 'CASH', invoices: [inv] });
    expect(r.operations).toHaveLength(1);
    expect(r.operations[0].base).toBe(500);
  });

  it('todas las operaciones tienen operationType=E (entrega) por defecto', () => {
    const r = buildModel349({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices: [
        makeEUInv({
          issueDate: '2026-05-10',
          lineNet: 1000,
          clientTaxId: 'DE1',
          clientName: 'X',
        }),
      ],
    });
    expect(r.operations[0].operationType).toBe('E');
  });

  it('totalOperations cuenta clientes UE únicos del periodo', () => {
    const r = buildModel349({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices: [
        makeEUInv({ issueDate: '2026-05-10', lineNet: 100, clientTaxId: 'DE1', clientName: 'X' }),
        makeEUInv({ issueDate: '2026-05-15', lineNet: 200, clientTaxId: 'DE2', clientName: 'Y' }),
        makeEUInv({ issueDate: '2026-05-20', lineNet: 50, clientTaxId: 'DE1', clientName: 'X' }),
      ],
    });
    expect(r.totalOperations).toBe(2);
  });
});
