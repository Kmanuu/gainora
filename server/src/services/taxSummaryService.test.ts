// ============================================================================
// taxSummaryService.test.ts — auditoría de cálculos 303/130 con casos AEAT
// ============================================================================
// Fija el comportamiento actual de las funciones puras. Los hallazgos del
// audit (IVA fijo 21% asumido, heurística mayBeExempt con base 15%, sin
// casilla 67/110 de cuotas a compensar) están documentados en DECISIONS.md
// y se atacan en PRs siguientes.
// ============================================================================

import { describe, it, expect } from 'vitest';
import {
  buildTaxBreakdown,
  buildTaxSummary,
  compute130,
  compute303,
  computeDeductibles,
  computeIncome,
  monthsInRangeUtc,
  type FixedCostInput,
  type InvoiceBreakdownInput,
  type InvoiceInput,
  type TaxRegime,
  type VariableCostInput,
} from './taxSummaryService.js';

// ---------------------------------------------------------------------------
// Fixtures helpers
// ---------------------------------------------------------------------------

const Q2_FROM = new Date(Date.UTC(2026, 3, 1)); // 1 abr
const Q2_TO = new Date(Date.UTC(2026, 6, 1)); // 1 jul

type MakeInvoiceOverrides = Omit<Partial<InvoiceInput>, 'lines'> & {
  lines: Array<{ vatRate: number; lineNet: number; surchargeRate?: number }>;
  taxRegime?: TaxRegime;
  irpf?: number;
};

function makeInvoice(overrides: MakeInvoiceOverrides): InvoiceInput {
  const subtotalNet = overrides.lines.reduce((s, l) => s + l.lineNet, 0);
  const totalVat = overrides.lines.reduce((s, l) => s + l.lineNet * (l.vatRate / 100), 0);
  const totalSurcharge = overrides.lines.reduce(
    (s, l) => s + l.lineNet * ((l.surchargeRate ?? 0) / 100),
    0,
  );
  const totalIrpf = overrides.irpf ?? 0;
  const totalGross = subtotalNet + totalVat + totalSurcharge - totalIrpf;
  return {
    status: overrides.status ?? 'ISSUED',
    issueDate: overrides.issueDate ?? new Date(Date.UTC(2026, 4, 15)),
    subtotalNet,
    totalVat,
    totalIrpf,
    totalGross,
    taxRegime: overrides.taxRegime ?? 'NATIONAL',
    lines: overrides.lines.map((l) => ({
      vatRate: l.vatRate,
      lineNet: l.lineNet,
      surchargeRate: l.surchargeRate ?? 0,
      lineSurcharge: l.lineNet * ((l.surchargeRate ?? 0) / 100),
    })),
    transactions: overrides.transactions ?? [],
  };
}

// ---------------------------------------------------------------------------
// monthsInRangeUtc
// ---------------------------------------------------------------------------

describe('monthsInRangeUtc', () => {
  it('cuenta los meses entre dos fechas UTC', () => {
    expect(monthsInRangeUtc(Q2_FROM, Q2_TO)).toBe(3);
  });
  it('devuelve 0 si las fechas coinciden', () => {
    expect(monthsInRangeUtc(Q2_FROM, Q2_FROM)).toBe(0);
  });
  it('cruza año natural', () => {
    expect(monthsInRangeUtc(new Date(Date.UTC(2025, 10, 1)), new Date(Date.UTC(2026, 1, 1)))).toBe(
      3,
    );
  });
});

// ---------------------------------------------------------------------------
// computeIncome — ACCRUAL
// ---------------------------------------------------------------------------

describe('computeIncome (ACCRUAL)', () => {
  it('agrega una factura nacional al tipo 21% en los buckets domésticos', () => {
    const invoices = [makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }] })];
    const inc = computeIncome(invoices, 'ACCRUAL', Q2_FROM, Q2_TO);
    expect(inc.count).toBe(1);
    expect(inc.net).toBe(1000);
    expect(inc.vat).toBeCloseTo(210, 6);
    expect(inc.domesticByVatRate.get('21')).toEqual({ base: 1000, vat: 210 });
    expect(inc.intraCommunityNet).toBe(0);
    expect(inc.exportNet).toBe(0);
  });

  it('mezcla tipos 4/10/21 en facturas separadas', () => {
    const invoices = [
      makeInvoice({ lines: [{ vatRate: 4, lineNet: 100 }] }),
      makeInvoice({ lines: [{ vatRate: 10, lineNet: 200 }] }),
      makeInvoice({ lines: [{ vatRate: 21, lineNet: 300 }] }),
    ];
    const inc = computeIncome(invoices, 'ACCRUAL', Q2_FROM, Q2_TO);
    expect(inc.net).toBe(600);
    expect(inc.vat).toBeCloseTo(4 + 20 + 63, 6);
    expect(inc.domesticByVatRate.get('4')).toEqual({ base: 100, vat: 4 });
    expect(inc.domesticByVatRate.get('10')).toEqual({ base: 200, vat: 20 });
    expect(inc.domesticByVatRate.get('21')).toEqual({ base: 300, vat: 63 });
  });

  it('excluye facturas VOIDED', () => {
    const invoices = [
      makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }] }),
      makeInvoice({ status: 'VOIDED', lines: [{ vatRate: 21, lineNet: 999 }] }),
    ];
    expect(computeIncome(invoices, 'ACCRUAL', Q2_FROM, Q2_TO).net).toBe(1000);
  });

  it('excluye facturas DRAFT (ACCRUAL solo cuenta ISSUED y PAID)', () => {
    const invoices = [makeInvoice({ status: 'DRAFT', lines: [{ vatRate: 21, lineNet: 500 }] })];
    expect(computeIncome(invoices, 'ACCRUAL', Q2_FROM, Q2_TO).count).toBe(0);
  });

  it('excluye facturas fuera del rango temporal', () => {
    const invoices = [
      makeInvoice({
        issueDate: new Date(Date.UTC(2026, 2, 31)), // 31-mar (Q1)
        lines: [{ vatRate: 21, lineNet: 1000 }],
      }),
    ];
    expect(computeIncome(invoices, 'ACCRUAL', Q2_FROM, Q2_TO).count).toBe(0);
  });

  it('clasifica entregas intracomunitarias en su bucket (IVA 0)', () => {
    const invoices = [
      makeInvoice({ taxRegime: 'EU_INTRA', lines: [{ vatRate: 0, lineNet: 500 }] }),
    ];
    const inc = computeIncome(invoices, 'ACCRUAL', Q2_FROM, Q2_TO);
    expect(inc.intraCommunityNet).toBe(500);
    expect(inc.intraCommunityVat).toBe(0);
    expect(inc.domesticByVatRate.size).toBe(0);
  });

  it('clasifica exportaciones a tercer país en exportNet', () => {
    const invoices = [makeInvoice({ taxRegime: 'NON_EU', lines: [{ vatRate: 0, lineNet: 800 }] })];
    const inc = computeIncome(invoices, 'ACCRUAL', Q2_FROM, Q2_TO);
    expect(inc.exportNet).toBe(800);
    expect(inc.intraCommunityNet).toBe(0);
    expect(inc.domesticByVatRate.size).toBe(0);
  });

  it('agrega recargo de equivalencia al bucket dedicado', () => {
    const invoices = [makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000, surchargeRate: 5.2 }] })];
    const inc = computeIncome(invoices, 'ACCRUAL', Q2_FROM, Q2_TO);
    expect(inc.surcharge).toBeCloseTo(52, 6);
    const bucket = inc.surchargeByRate.get('5.2');
    expect(bucket?.base).toBe(1000);
    expect(bucket?.surcharge).toBeCloseTo(52, 6);
  });

  it('suma irpf retenido cuando la factura lleva retención', () => {
    const invoices = [makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }], irpf: 150 })];
    expect(computeIncome(invoices, 'ACCRUAL', Q2_FROM, Q2_TO).irpf).toBe(150);
  });

  // --- Hallazgo #5: rectificativas con appliedAt ---

  it('appliedAt redirige la factura al Q indicado (rectificativa MATERIAL_ERROR)', () => {
    // issueDate = mayo (Q2) pero appliedAt = enero (Q1). Debe contar en Q1, no Q2.
    const inv = makeInvoice({
      issueDate: new Date(Date.UTC(2026, 4, 15)),
      lines: [{ vatRate: 21, lineNet: -1000 }], // rectificativa = negativos
    });
    inv.appliedAt = new Date(Date.UTC(2026, 0, 15)); // Q1
    const Q1_FROM = new Date(Date.UTC(2026, 0, 1));
    const Q1_TO = new Date(Date.UTC(2026, 3, 1));
    expect(computeIncome([inv], 'ACCRUAL', Q1_FROM, Q1_TO).net).toBe(-1000);
    expect(computeIncome([inv], 'ACCRUAL', Q2_FROM, Q2_TO).net).toBe(0);
  });

  it('sin appliedAt explícito, usa issueDate (comportamiento preservado)', () => {
    const inv = makeInvoice({
      issueDate: new Date(Date.UTC(2026, 4, 15)), // Q2
      lines: [{ vatRate: 21, lineNet: 1000 }],
    });
    expect(computeIncome([inv], 'ACCRUAL', Q2_FROM, Q2_TO).net).toBe(1000);
  });

  it('rectificativa POST_DISCOUNT (sin appliedAt) cuenta en su Q de emisión', () => {
    // El controller para POST_DISCOUNT NO setea appliedAt → cae al issueDate
    const original = makeInvoice({
      issueDate: new Date(Date.UTC(2026, 0, 15)), // Q1
      lines: [{ vatRate: 21, lineNet: 1000 }],
    });
    const rectifying = makeInvoice({
      issueDate: new Date(Date.UTC(2026, 4, 15)), // Q2: rectificativa por descuento
      lines: [{ vatRate: 21, lineNet: -200 }],
    });
    const Q1_FROM = new Date(Date.UTC(2026, 0, 1));
    const Q1_TO = new Date(Date.UTC(2026, 3, 1));
    // Q1: solo la original
    expect(computeIncome([original, rectifying], 'ACCRUAL', Q1_FROM, Q1_TO).net).toBe(1000);
    // Q2: solo el descuento
    expect(computeIncome([original, rectifying], 'ACCRUAL', Q2_FROM, Q2_TO).net).toBe(-200);
  });

  it('rectificativa MATERIAL_ERROR con appliedAt cuenta en el Q de la original', () => {
    const original = makeInvoice({
      issueDate: new Date(Date.UTC(2026, 0, 15)), // Q1
      lines: [{ vatRate: 21, lineNet: 1000 }],
    });
    const rectifying = makeInvoice({
      issueDate: new Date(Date.UTC(2026, 4, 15)), // emitida en Q2
      lines: [{ vatRate: 21, lineNet: -100 }], // descuento de 100€ por error
    });
    rectifying.appliedAt = original.issueDate; // motivo MATERIAL_ERROR → Q1
    const Q1_FROM = new Date(Date.UTC(2026, 0, 1));
    const Q1_TO = new Date(Date.UTC(2026, 3, 1));
    // Q1: original + rectificativa (ambas)
    expect(computeIncome([original, rectifying], 'ACCRUAL', Q1_FROM, Q1_TO).net).toBe(900);
    // Q2: nada (la rectificativa se redirigió a Q1)
    expect(computeIncome([original, rectifying], 'ACCRUAL', Q2_FROM, Q2_TO).net).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// computeIncome — CASH (prorrateo por cobros)
// ---------------------------------------------------------------------------

describe('computeIncome (CASH)', () => {
  it('prorratea por la fracción cobrada en el periodo', () => {
    // Factura 1000 + 210 IVA = 1210 gross. Cobro de 605 (50%) dentro del Q2.
    const inv = makeInvoice({
      lines: [{ vatRate: 21, lineNet: 1000 }],
      transactions: [{ paidAt: new Date(Date.UTC(2026, 4, 10)), amount: 605 }],
    });
    const inc = computeIncome([inv], 'CASH', Q2_FROM, Q2_TO);
    expect(inc.count).toBe(1);
    expect(inc.net).toBeCloseTo(500, 6);
    expect(inc.vat).toBeCloseTo(105, 6);
  });

  it('descarta facturas sin cobros en el periodo', () => {
    const inv = makeInvoice({
      lines: [{ vatRate: 21, lineNet: 1000 }],
      transactions: [{ paidAt: new Date(Date.UTC(2026, 1, 1)), amount: 1210 }], // febrero
    });
    expect(computeIncome([inv], 'CASH', Q2_FROM, Q2_TO).count).toBe(0);
  });

  it('considera cobros sobre facturas ISSUED no pagadas del todo', () => {
    const inv = makeInvoice({
      lines: [{ vatRate: 21, lineNet: 1000 }],
      transactions: [{ paidAt: new Date(Date.UTC(2026, 4, 5)), amount: 121 }], // 10%
    });
    const inc = computeIncome([inv], 'CASH', Q2_FROM, Q2_TO);
    expect(inc.net).toBeCloseTo(100, 6);
    expect(inc.vat).toBeCloseTo(21, 6);
  });

  it('excluye facturas VOIDED incluso si tienen transacciones en el periodo', () => {
    const inv = makeInvoice({
      status: 'VOIDED',
      lines: [{ vatRate: 21, lineNet: 1000 }],
      transactions: [{ paidAt: new Date(Date.UTC(2026, 4, 10)), amount: 1210 }],
    });
    expect(computeIncome([inv], 'CASH', Q2_FROM, Q2_TO).count).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// computeDeductibles
// ---------------------------------------------------------------------------

describe('computeDeductibles', () => {
  it('prorratea FixedCost MONTHLY por meses del periodo y asume 21% si no hay vatRate explícito', () => {
    // 121€/mes incluyendo IVA 21% → 100 neto + 21 IVA por mes × 3 meses
    const fixed: FixedCostInput[] = [
      { amount: 121, frequency: 'MONTHLY', isActive: true, isInvestment: false },
    ];
    const ded = computeDeductibles(fixed, [], Q2_FROM, Q2_TO);
    expect(ded.fixedCurrNet).toBeCloseTo(300, 4);
    expect(ded.fixedCurrVat).toBeCloseTo(63, 4);
  });

  it('respeta el vatRate del FixedCost si está especificado — 10% (algunos suministros)', () => {
    // 110€/mes incluyendo IVA 10% → 100 neto + 10 IVA por mes × 3 meses
    const fixed: FixedCostInput[] = [
      { amount: 110, vatRate: 10, frequency: 'MONTHLY', isActive: true, isInvestment: false },
    ];
    const ded = computeDeductibles(fixed, [], Q2_FROM, Q2_TO);
    expect(ded.fixedCurrNet).toBeCloseTo(300, 4);
    expect(ded.fixedCurrVat).toBeCloseTo(30, 4);
  });

  it('respeta vatRate = 0 (alquileres Art. 20 LIVA, seguros) — IVA soportado 0', () => {
    // 500€/mes alquiler EXENTO → 500 neto + 0 IVA × 3 meses
    const fixed: FixedCostInput[] = [
      { amount: 500, vatRate: 0, frequency: 'MONTHLY', isActive: true, isInvestment: false },
    ];
    const ded = computeDeductibles(fixed, [], Q2_FROM, Q2_TO);
    expect(ded.fixedCurrNet).toBeCloseTo(1500, 4);
    expect(ded.fixedCurrVat).toBe(0);
  });

  it('respeta vatRate = 4 (libros, prensa) en FixedCost', () => {
    // 104€/mes con IVA 4% → 100 neto + 4 IVA por mes × 3 meses
    const fixed: FixedCostInput[] = [
      { amount: 104, vatRate: 4, frequency: 'MONTHLY', isActive: true, isInvestment: false },
    ];
    const ded = computeDeductibles(fixed, [], Q2_FROM, Q2_TO);
    expect(ded.fixedCurrNet).toBeCloseTo(300, 4);
    expect(ded.fixedCurrVat).toBeCloseTo(12, 4);
  });

  it('mezcla FixedCost con vatRate distintos en el mismo trimestre', () => {
    const fixed: FixedCostInput[] = [
      // Alquiler exento (Art. 20 LIVA)
      { amount: 500, vatRate: 0, frequency: 'MONTHLY', isActive: true, isInvestment: false },
      // Internet al 21% estándar
      { amount: 60.5, vatRate: 21, frequency: 'MONTHLY', isActive: true, isInvestment: false },
      // Suministro al 10%
      { amount: 22, vatRate: 10, frequency: 'MONTHLY', isActive: true, isInvestment: false },
    ];
    const ded = computeDeductibles(fixed, [], Q2_FROM, Q2_TO);
    // Neto: (500 + 50 + 20) × 3 = 1710
    expect(ded.fixedCurrNet).toBeCloseTo(1710, 2);
    // IVA: (0 + 10.5 + 2) × 3 = 37.5
    expect(ded.fixedCurrVat).toBeCloseTo(37.5, 2);
  });

  it('separa inversión de corriente', () => {
    const fixed: FixedCostInput[] = [
      { amount: 121, frequency: 'MONTHLY', isActive: true, isInvestment: true },
    ];
    const ded = computeDeductibles(fixed, [], Q2_FROM, Q2_TO);
    expect(ded.fixedInvNet).toBeCloseTo(300, 4);
    expect(ded.fixedCurrNet).toBe(0);
  });

  it('excluye FixedCost inactivos', () => {
    const fixed: FixedCostInput[] = [
      { amount: 121, frequency: 'MONTHLY', isActive: false, isInvestment: false },
    ];
    expect(computeDeductibles(fixed, [], Q2_FROM, Q2_TO).fixedCurrNet).toBe(0);
  });

  it('prorratea QUARTERLY como 1× en un trimestre y YEARLY como 0.25×', () => {
    const fixed: FixedCostInput[] = [
      { amount: 121, frequency: 'QUARTERLY', isActive: true, isInvestment: false },
      { amount: 1210, frequency: 'YEARLY', isActive: true, isInvestment: false },
    ];
    const ded = computeDeductibles(fixed, [], Q2_FROM, Q2_TO);
    // Q: 121/1.21 = 100 neto. Y: (1210/1.21) * 0.25 = 250 neto. Total = 350
    expect(ded.fixedCurrNet).toBeCloseTo(350, 4);
  });

  it('VariableCost respeta vatRate del propio gasto', () => {
    const vars: VariableCostInput[] = [
      {
        amount: 110,
        priceIncludesVat: true,
        vatRate: 10,
        isInvestment: false,
        date: new Date(Date.UTC(2026, 4, 10)),
      },
    ];
    const ded = computeDeductibles([], vars, Q2_FROM, Q2_TO);
    expect(ded.varCurrNet).toBeCloseTo(100, 4);
    expect(ded.varCurrVat).toBeCloseTo(10, 4);
  });

  it('VariableCost con priceIncludesVat=false trata amount como neto', () => {
    const vars: VariableCostInput[] = [
      {
        amount: 100,
        priceIncludesVat: false,
        vatRate: 21,
        isInvestment: false,
        date: new Date(Date.UTC(2026, 4, 10)),
      },
    ];
    const ded = computeDeductibles([], vars, Q2_FROM, Q2_TO);
    expect(ded.varCurrNet).toBe(100);
    expect(ded.varCurrVat).toBeCloseTo(21, 4);
  });

  it('VariableCost multiplica por quantity', () => {
    const vars: VariableCostInput[] = [
      {
        amount: 100,
        quantity: 3,
        priceIncludesVat: false,
        vatRate: 21,
        isInvestment: false,
        date: new Date(Date.UTC(2026, 4, 10)),
      },
    ];
    const ded = computeDeductibles([], vars, Q2_FROM, Q2_TO);
    expect(ded.varCurrNet).toBe(300);
    expect(ded.varCurrVat).toBeCloseTo(63, 4);
  });

  it('descarta VariableCost fuera del rango', () => {
    const vars: VariableCostInput[] = [
      {
        amount: 100,
        priceIncludesVat: false,
        vatRate: 21,
        isInvestment: false,
        date: new Date(Date.UTC(2026, 2, 15)), // Q1
      },
    ];
    expect(computeDeductibles([], vars, Q2_FROM, Q2_TO).varCurrNet).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// compute303
// ---------------------------------------------------------------------------

describe('compute303', () => {
  it('resta IVA soportado del repercutido y marca TO_PAY si positivo', () => {
    const inc = computeIncome(
      [makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }] })],
      'ACCRUAL',
      Q2_FROM,
      Q2_TO,
    );
    const ded = computeDeductibles(
      [{ amount: 121, frequency: 'MONTHLY', isActive: true, isInvestment: false }],
      [],
      Q2_FROM,
      Q2_TO,
    );
    const r = compute303(inc, ded);
    expect(r.vatRepercutido).toBeCloseTo(210, 4);
    expect(r.vatSoportado).toBeCloseTo(63, 4);
    expect(r.result).toBeCloseTo(147, 4);
    expect(r.status).toBe('TO_PAY');
  });

  it('marca TO_COMPENSATE cuando el soportado supera al repercutido', () => {
    const inc = computeIncome(
      [makeInvoice({ lines: [{ vatRate: 21, lineNet: 100 }] })],
      'ACCRUAL',
      Q2_FROM,
      Q2_TO,
    );
    const ded = computeDeductibles(
      [{ amount: 1210, frequency: 'MONTHLY', isActive: true, isInvestment: false }],
      [],
      Q2_FROM,
      Q2_TO,
    );
    const r = compute303(inc, ded);
    expect(r.result).toBeLessThan(0);
    expect(r.status).toBe('TO_COMPENSATE');
  });

  it('incluye IVA de bienes de inversión en el soportado total', () => {
    const inc = computeIncome([], 'ACCRUAL', Q2_FROM, Q2_TO);
    const ded = computeDeductibles(
      [{ amount: 121, frequency: 'MONTHLY', isActive: true, isInvestment: true }],
      [],
      Q2_FROM,
      Q2_TO,
    );
    expect(compute303(inc, ded).vatSoportado).toBeCloseTo(63, 4);
  });

  it('entregas intracomunitarias NO suman al IVA repercutido (autorrepercusión, neutro)', () => {
    const inc = computeIncome(
      [makeInvoice({ taxRegime: 'EU_INTRA', lines: [{ vatRate: 0, lineNet: 500 }] })],
      'ACCRUAL',
      Q2_FROM,
      Q2_TO,
    );
    expect(compute303(inc, computeDeductibles([], [], Q2_FROM, Q2_TO)).vatRepercutido).toBe(0);
  });

  // --- Casilla 67 (cuotas a compensar de Q anterior) — Hallazgo #3 ---

  it('compensationFromPrevious reduce el resultado a ingresar', () => {
    const inc = computeIncome(
      [makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }] })],
      'ACCRUAL',
      Q2_FROM,
      Q2_TO,
    );
    const ded = computeDeductibles([], [], Q2_FROM, Q2_TO);
    // Sin compensación: 210 a ingresar. Con 50€ compensación previa: 160.
    const r = compute303({ income: inc, deductibles: ded, compensationFromPrevious: 50 });
    expect(r.vatRepercutido).toBeCloseTo(210, 4);
    expect(r.compensationApplied).toBe(50);
    expect(r.result).toBeCloseTo(160, 4);
    expect(r.carryForwardCompensation).toBe(0);
    expect(r.status).toBe('TO_PAY');
  });

  it('compensación previa mayor que resultado: aplica solo lo necesario, arrastra el resto', () => {
    const inc = computeIncome(
      [makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }] })],
      'ACCRUAL',
      Q2_FROM,
      Q2_TO,
    );
    const ded = computeDeductibles([], [], Q2_FROM, Q2_TO);
    // Resultado pre-compensación: 210. Compensación previa: 500. Aplica 210,
    // result = 0, arrastra 290 al siguiente Q.
    const r = compute303({ income: inc, deductibles: ded, compensationFromPrevious: 500 });
    expect(r.compensationApplied).toBe(210);
    expect(r.result).toBe(0);
    expect(r.carryForwardCompensation).toBe(290);
    expect(r.status).toBe('TO_PAY'); // 0 ya entra en >=0
  });

  it('Q con saldo negativo + compensación previa: ambos se acumulan', () => {
    const inc = computeIncome(
      [makeInvoice({ lines: [{ vatRate: 21, lineNet: 100 }] })],
      'ACCRUAL',
      Q2_FROM,
      Q2_TO,
    );
    const ded = computeDeductibles(
      [{ amount: 1210, vatRate: 21, frequency: 'MONTHLY', isActive: true, isInvestment: false }],
      [],
      Q2_FROM,
      Q2_TO,
    );
    // beforeCompensation = 21 - (1000*3) IVA soportado = negativo
    // Más 100€ de Q anterior. carryForward acumula todo.
    const r = compute303({ income: inc, deductibles: ded, compensationFromPrevious: 100 });
    expect(r.compensationApplied).toBe(0);
    expect(r.result).toBeLessThan(0);
    expect(r.carryForwardCompensation).toBeCloseTo(100 + Math.abs(r.result), 4);
    expect(r.status).toBe('TO_COMPENSATE');
  });

  it('signature antigua compute303(income, deductibles) sigue funcionando — compat retroactiva', () => {
    const inc = computeIncome(
      [makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }] })],
      'ACCRUAL',
      Q2_FROM,
      Q2_TO,
    );
    const ded = computeDeductibles([], [], Q2_FROM, Q2_TO);
    const r = compute303(inc, ded);
    expect(r.result).toBeCloseTo(210, 4);
    expect(r.compensationApplied).toBe(0);
    expect(r.carryForwardCompensation).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// compute130 — pago fraccionado IRPF
// ---------------------------------------------------------------------------

describe('compute130', () => {
  it('Q1 sin previos: 20% del beneficio menos retenciones', () => {
    const inc = computeIncome(
      [makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }] })],
      'ACCRUAL',
      Q2_FROM,
      Q2_TO,
    );
    const ded = computeDeductibles([], [], Q2_FROM, Q2_TO);
    const r = compute130({
      year: 2026,
      quarter: 1,
      quarterIncome: inc,
      quarterDeductibles: ded,
      ytdIncome: inc,
      ytdDeductibles: ded,
      prevQuartersYtd: [],
    });
    // ytdProfit 1000, retención 0, previos 0 → 200
    expect(r.estimate).toBeCloseTo(200, 4);
    expect(r.previousPayments).toBe(0);
    expect(r.previousPaymentsOverridden).toBe(false);
  });

  it('estimate nunca es negativo (clamp a 0)', () => {
    const incIrpf = computeIncome(
      [makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }], irpf: 500 })],
      'ACCRUAL',
      Q2_FROM,
      Q2_TO,
    );
    const ded = computeDeductibles([], [], Q2_FROM, Q2_TO);
    const r = compute130({
      year: 2026,
      quarter: 1,
      quarterIncome: incIrpf,
      quarterDeductibles: ded,
      ytdIncome: incIrpf,
      ytdDeductibles: ded,
      prevQuartersYtd: [],
    });
    // 200 - 500 = -300 → max(0, ...) = 0
    expect(r.estimate).toBe(0);
  });

  it('Q2 resta el pago fraccionado del Q1 (acumulativo)', () => {
    // Q1: 1000 benef → estPrev = 200
    // Q2 YTD: 2000 benef → 400 − 200 = 200
    const incQ2 = computeIncome(
      [makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }] })],
      'ACCRUAL',
      Q2_FROM,
      Q2_TO,
    );
    const ytd = {
      ...incQ2,
      net: 2000,
      irpf: 0,
    };
    const prevQ1 = {
      ...incQ2,
      net: 1000,
      irpf: 0,
    };
    const empty = computeDeductibles([], [], Q2_FROM, Q2_TO);
    const r = compute130({
      year: 2026,
      quarter: 2,
      quarterIncome: incQ2,
      quarterDeductibles: empty,
      ytdIncome: ytd,
      ytdDeductibles: empty,
      prevQuartersYtd: [{ quarter: 1, income: prevQ1, deductibles: empty }],
    });
    expect(r.previousPayments).toBeCloseTo(200, 4);
    expect(r.estimate).toBeCloseTo(200, 4);
  });

  it('override manual sustituye al cálculo recursivo del Q previo', () => {
    const incQ2 = computeIncome([], 'ACCRUAL', Q2_FROM, Q2_TO);
    const empty = computeDeductibles([], [], Q2_FROM, Q2_TO);
    const ytd = { ...incQ2, net: 2000 };
    const r = compute130({
      year: 2026,
      quarter: 2,
      quarterIncome: incQ2,
      quarterDeductibles: empty,
      ytdIncome: ytd,
      ytdDeductibles: empty,
      prevQuartersYtd: [{ quarter: 1, income: { ...incQ2, net: 1000 }, deductibles: empty }],
      overrides: { 1: 175 }, // usuario declara que pagó 175 en Q1
    });
    expect(r.previousPayments).toBe(175);
    expect(r.previousPaymentsOverridden).toBe(true);
    expect(r.estimate).toBeCloseTo(2000 * 0.2 - 175, 4); // 225
  });

  it('mayBeExempt = true cuando IRPF retenido cubre >70% de la base 15%', () => {
    // Heurística actual: irpf / (net*0.15) > 0.7. Con net=1000 e irpf=120 → 120/150 = 0.8 → true
    const inc = computeIncome(
      [makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }], irpf: 120 })],
      'ACCRUAL',
      Q2_FROM,
      Q2_TO,
    );
    const empty = computeDeductibles([], [], Q2_FROM, Q2_TO);
    const r = compute130({
      year: 2026,
      quarter: 1,
      quarterIncome: inc,
      quarterDeductibles: empty,
      ytdIncome: inc,
      ytdDeductibles: empty,
      prevQuartersYtd: [],
    });
    expect(r.mayBeExempt).toBe(true);
  });

  it('mayBeExempt = false sin facturación', () => {
    const inc = computeIncome([], 'ACCRUAL', Q2_FROM, Q2_TO);
    const empty = computeDeductibles([], [], Q2_FROM, Q2_TO);
    const r = compute130({
      year: 2026,
      quarter: 1,
      quarterIncome: inc,
      quarterDeductibles: empty,
      ytdIncome: inc,
      ytdDeductibles: empty,
      prevQuartersYtd: [],
    });
    expect(r.mayBeExempt).toBe(false);
  });

  it('mayBeExempt usa irpfBaseRate del tenant — nuevo autónomo al 7% (Art. 95.1 RIRPF)', () => {
    // Antes de la PR del 2026-05-21 esto era imposible: 15% hardcoded
    // Ahora: con 100€ neto e IRPF 7€ → 7 / (100 × 0.07) = 1.0 > 0.7 → exempt
    const inc = computeIncome(
      [makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }], irpf: 70 })],
      'ACCRUAL',
      Q2_FROM,
      Q2_TO,
    );
    const empty = computeDeductibles([], [], Q2_FROM, Q2_TO);
    const r = compute130({
      year: 2026,
      quarter: 1,
      quarterIncome: inc,
      quarterDeductibles: empty,
      ytdIncome: inc,
      ytdDeductibles: empty,
      prevQuartersYtd: [],
      irpfBaseRate: 0.07,
    });
    expect(r.mayBeExempt).toBe(true);
  });

  it('mayBeExempt con irpfBaseRate 19% (algunos profesionales)', () => {
    // 1000 neto, IRPF 150 → 150 / (1000 × 0.19) = 0.789 > 0.7 → exempt
    const inc = computeIncome(
      [makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }], irpf: 150 })],
      'ACCRUAL',
      Q2_FROM,
      Q2_TO,
    );
    const empty = computeDeductibles([], [], Q2_FROM, Q2_TO);
    const r = compute130({
      year: 2026,
      quarter: 1,
      quarterIncome: inc,
      quarterDeductibles: empty,
      ytdIncome: inc,
      ytdDeductibles: empty,
      prevQuartersYtd: [],
      irpfBaseRate: 0.19,
    });
    expect(r.mayBeExempt).toBe(true);
  });

  it('mismo dato cambia mayBeExempt según irpfBaseRate del tenant', () => {
    // 1000 neto, IRPF 70 retenido.
    // - Al 7%: 70 / (1000×0.07) = 1.0 → exempt true
    // - Al 15%: 70 / (1000×0.15) = 0.467 → exempt false
    const inc = computeIncome(
      [makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }], irpf: 70 })],
      'ACCRUAL',
      Q2_FROM,
      Q2_TO,
    );
    const empty = computeDeductibles([], [], Q2_FROM, Q2_TO);
    const base: Omit<Parameters<typeof compute130>[0], 'irpfBaseRate'> = {
      year: 2026,
      quarter: 1,
      quarterIncome: inc,
      quarterDeductibles: empty,
      ytdIncome: inc,
      ytdDeductibles: empty,
      prevQuartersYtd: [],
    };
    expect(compute130({ ...base, irpfBaseRate: 0.07 }).mayBeExempt).toBe(true);
    expect(compute130({ ...base, irpfBaseRate: 0.15 }).mayBeExempt).toBe(false);
  });

  // --- Hallazgo #4: mayBeExempt según Art. 109.2 RIRPF (año anterior) ---

  it('mayBeExempt con previousYearIncome usa esa base (Art. 109.2 RIRPF)', () => {
    // Año anterior: 50.000€ facturados, 8.000€ retenidos (16%).
    // 8000 / (50000 × 0.15) = 1.067 > 0.7 → exento (basis = PREV_YEAR)
    const incQ = computeIncome(
      [makeInvoice({ lines: [{ vatRate: 21, lineNet: 100 }], irpf: 0 })],
      'ACCRUAL',
      Q2_FROM,
      Q2_TO,
    );
    const empty = computeDeductibles([], [], Q2_FROM, Q2_TO);
    const r = compute130({
      year: 2026,
      quarter: 2,
      quarterIncome: incQ,
      quarterDeductibles: empty,
      ytdIncome: incQ,
      ytdDeductibles: empty,
      prevQuartersYtd: [],
      previousYearIncome: { net: 50000, irpf: 8000 },
    });
    expect(r.mayBeExempt).toBe(true);
    expect(r.mayBeExemptBasis).toBe('PREV_YEAR');
  });

  it('mayBeExempt fallback a Q en curso si previousYearIncome ausente', () => {
    const incQ = computeIncome(
      [makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }], irpf: 120 })],
      'ACCRUAL',
      Q2_FROM,
      Q2_TO,
    );
    const empty = computeDeductibles([], [], Q2_FROM, Q2_TO);
    const r = compute130({
      year: 2026,
      quarter: 2,
      quarterIncome: incQ,
      quarterDeductibles: empty,
      ytdIncome: incQ,
      ytdDeductibles: empty,
      prevQuartersYtd: [],
      // sin previousYearIncome
    });
    // 120 / (1000×0.15) = 0.8 > 0.7 → exempt true, basis APROX
    expect(r.mayBeExempt).toBe(true);
    expect(r.mayBeExemptBasis).toBe('CURRENT_QUARTER_APPROX');
  });

  it('previousYearIncome con net=0 cae al fallback (autónomo nuevo)', () => {
    const incQ = computeIncome(
      [makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }], irpf: 120 })],
      'ACCRUAL',
      Q2_FROM,
      Q2_TO,
    );
    const empty = computeDeductibles([], [], Q2_FROM, Q2_TO);
    const r = compute130({
      year: 2026,
      quarter: 2,
      quarterIncome: incQ,
      quarterDeductibles: empty,
      ytdIncome: incQ,
      ytdDeductibles: empty,
      prevQuartersYtd: [],
      previousYearIncome: { net: 0, irpf: 0 }, // sin facturación previa
    });
    expect(r.mayBeExemptBasis).toBe('CURRENT_QUARTER_APPROX');
  });

  it('previousYearIncome con poca retención → no exento, basis PREV_YEAR', () => {
    // Año anterior: 50.000€ facturados, 3.000€ retenidos (6%).
    // 3000 / (50000 × 0.15) = 0.4 ≤ 0.7 → NO exento
    const incQ = computeIncome([], 'ACCRUAL', Q2_FROM, Q2_TO);
    const empty = computeDeductibles([], [], Q2_FROM, Q2_TO);
    const r = compute130({
      year: 2026,
      quarter: 2,
      quarterIncome: incQ,
      quarterDeductibles: empty,
      ytdIncome: incQ,
      ytdDeductibles: empty,
      prevQuartersYtd: [],
      previousYearIncome: { net: 50000, irpf: 3000 },
    });
    expect(r.mayBeExempt).toBe(false);
    expect(r.mayBeExemptBasis).toBe('PREV_YEAR');
  });

  it('sin irpfBaseRate explícito, usa DEFAULT_IRPF_RATE (15%) — preserva comportamiento previo', () => {
    const inc = computeIncome(
      [makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }], irpf: 120 })],
      'ACCRUAL',
      Q2_FROM,
      Q2_TO,
    );
    const empty = computeDeductibles([], [], Q2_FROM, Q2_TO);
    // 120 / (1000×0.15) = 0.8 > 0.7 → exempt true (mismo resultado que pre-PR)
    expect(
      compute130({
        year: 2026,
        quarter: 1,
        quarterIncome: inc,
        quarterDeductibles: empty,
        ytdIncome: inc,
        ytdDeductibles: empty,
        prevQuartersYtd: [],
      }).mayBeExempt,
    ).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// buildTaxSummary — orquestador completo
// ---------------------------------------------------------------------------

describe('buildTaxSummary', () => {
  it('genera el shape completo de TaxSummaryData para un Q2 simple', () => {
    const data = buildTaxSummary({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices: [makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }] })],
      fixedCosts: [],
      variableCosts: [],
    });
    expect(data.period).toEqual({
      year: 2026,
      quarter: 2,
      from: '2026-04-01T00:00:00.000Z',
      to: '2026-07-01T00:00:00.000Z',
      label: 'Q2 2026',
    });
    expect(data.invoices.totalNet).toBe(1000);
    expect(data.invoices.totalVat).toBe(210);
    expect(data.invoices.totalGross).toBe(1210);
    expect(data.model303).toEqual({
      vatRepercutido: 210,
      vatSoportado: 0,
      compensationApplied: 0,
      result: 210,
      carryForwardCompensation: 0,
      status: 'TO_PAY',
    });
    expect(data.model130.ytdProfit).toBe(1000);
    expect(data.monthsBreakdown).toHaveLength(3);
    expect(data.monthsBreakdown[1]).toEqual({ month: 5, label: 'May', net: 1000, vat: 210 });
  });

  it('arrastra casilla 67 de Q1 a Q2 (autónomo con saldo a compensar)', () => {
    // Q1: 1 factura nacional 100€, 1 gasto fijo grande con mucho IVA → TO_COMPENSATE
    // Q2: 1 factura nacional 1000€ — la compensación de Q1 reduce lo a ingresar.
    const data = buildTaxSummary({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices: [
        // Q1 factura
        makeInvoice({
          issueDate: new Date(Date.UTC(2026, 1, 15)),
          lines: [{ vatRate: 21, lineNet: 100 }],
        }),
        // Q2 factura
        makeInvoice({
          issueDate: new Date(Date.UTC(2026, 4, 15)),
          lines: [{ vatRate: 21, lineNet: 1000 }],
        }),
      ],
      // Gasto fijo MONTHLY → cuenta en TODOS los Qs. Para que solo afecte Q1
      // tendríamos que usar VariableCost con fecha en Q1.
      fixedCosts: [],
      variableCosts: [
        // 1000€ + IVA 210€ = 1210€ gasto puntual en Q1
        {
          amount: 1000,
          vatRate: 21,
          priceIncludesVat: false,
          isInvestment: false,
          date: new Date(Date.UTC(2026, 1, 20)),
        },
      ],
    });
    // Q2 standalone: 1000 net * 21% = 210 IVA repercutido, 0 IVA soportado.
    // Q1 dejó saldo a compensar: 100*0.21 - 210 = -189. Se arrastra 189.
    // Q2 result = 210 - 189 = 21
    expect(data.model303.vatRepercutido).toBe(210);
    expect(data.model303.compensationApplied).toBe(189);
    expect(data.model303.result).toBe(21);
    expect(data.model303.status).toBe('TO_PAY');
  });

  it('override taxOverridesModel303 sustituye al cálculo recursivo del Q anterior', () => {
    const data = buildTaxSummary({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices: [
        makeInvoice({
          issueDate: new Date(Date.UTC(2026, 4, 15)),
          lines: [{ vatRate: 21, lineNet: 1000 }],
        }),
      ],
      fixedCosts: [],
      variableCosts: [],
      // Usuario declara que en Q1 tenía -50 (a compensar)
      taxOverridesModel303: { '2026': { '1': -50 } },
    });
    // Q2 result = 210 - 50 = 160
    expect(data.model303.compensationApplied).toBe(50);
    expect(data.model303.result).toBe(160);
  });

  it('propaga irpfBaseRate del input a compute130', () => {
    // Misma factura Q2 (abril 15), dos rates distintos del tenant → mayBeExempt distinto
    const invoices = [
      makeInvoice({
        issueDate: new Date(Date.UTC(2026, 4, 15)),
        lines: [{ vatRate: 21, lineNet: 1000 }],
        irpf: 70,
      }),
    ];
    const at7 = buildTaxSummary({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices,
      fixedCosts: [],
      variableCosts: [],
      irpfBaseRate: 0.07,
    });
    const at15 = buildTaxSummary({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices,
      fixedCosts: [],
      variableCosts: [],
      irpfBaseRate: 0.15,
    });
    expect(at7.model130.mayBeExempt).toBe(true);
    expect(at15.model130.mayBeExempt).toBe(false);
  });

  it('procesa overrides numericos del taxOverridesModel130 con clave string', () => {
    const data = buildTaxSummary({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices: [],
      fixedCosts: [],
      variableCosts: [],
      taxOverridesModel130: { '2026': { '1': 99 } },
    });
    expect(data.model130.previousPayments).toBe(99);
    expect(data.model130.previousPaymentsOverridden).toBe(true);
  });

  it('ignora overrides de otros años', () => {
    const data = buildTaxSummary({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices: [],
      fixedCosts: [],
      variableCosts: [],
      taxOverridesModel130: { '2025': { '1': 999 } },
    });
    expect(data.model130.previousPayments).toBe(0);
    expect(data.model130.previousPaymentsOverridden).toBe(false);
  });

  it('intra-community va a su bucket y NO contamina IVA repercutido del 303', () => {
    const data = buildTaxSummary({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices: [
        makeInvoice({ lines: [{ vatRate: 21, lineNet: 1000 }] }),
        makeInvoice({ taxRegime: 'EU_INTRA', lines: [{ vatRate: 0, lineNet: 500 }] }),
      ],
      fixedCosts: [],
      variableCosts: [],
    });
    expect(data.invoices.intraCommunity).toEqual({ base: 500, vat: 0 });
    expect(data.model303.vatRepercutido).toBe(210);
    // El net total sí incluye intra (al cliente le suma como ingreso)
    expect(data.invoices.totalNet).toBe(1500);
  });
});

// ---------------------------------------------------------------------------
// buildTaxBreakdown — trazabilidad factura a factura (criterio #5 sello 99.99%)
// ---------------------------------------------------------------------------

function makeBreakdownInvoice(o: {
  id: string;
  number?: string | null;
  series?: string;
  issueDate: Date;
  appliedAt?: Date;
  lineNet: number;
  vatRate: number;
  irpf?: number;
  taxRegime?: TaxRegime;
  clientName?: string;
  status?: InvoiceInput['status'];
  rectifies?: { number: string; series: string } | null;
  rectificationReason?: string | null;
}): InvoiceBreakdownInput {
  const subtotalNet = o.lineNet;
  const totalVat = o.lineNet * (o.vatRate / 100);
  const totalIrpf = o.irpf ?? 0;
  return {
    id: o.id,
    number: o.number ?? `A-${o.id}`,
    series: o.series ?? 'A',
    status: o.status ?? 'ISSUED',
    issueDate: o.issueDate,
    appliedAt: o.appliedAt,
    subtotalNet,
    totalVat,
    totalIrpf,
    totalGross: subtotalNet + totalVat - totalIrpf,
    taxRegime: o.taxRegime ?? 'NATIONAL',
    clientName: o.clientName ?? 'Cliente Test',
    rectificationReason: o.rectificationReason ?? null,
    rectifies: o.rectifies ?? null,
    lines: [
      {
        vatRate: o.vatRate,
        lineNet: o.lineNet,
        surchargeRate: 0,
        lineSurcharge: 0,
      },
    ],
    transactions: [],
  };
}

describe('buildTaxBreakdown', () => {
  it('devuelve solo facturas del periodo (ACCRUAL)', () => {
    const result = buildTaxBreakdown({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices: [
        // Q1 - fuera
        makeBreakdownInvoice({
          id: 'q1-inv',
          issueDate: new Date(Date.UTC(2026, 0, 15)),
          lineNet: 100,
          vatRate: 21,
        }),
        // Q2 - dentro
        makeBreakdownInvoice({
          id: 'q2-inv',
          issueDate: new Date(Date.UTC(2026, 4, 15)),
          lineNet: 1000,
          vatRate: 21,
        }),
      ],
      fixedCosts: [],
      variableCosts: [],
    });
    expect(result.invoices).toHaveLength(1);
    expect(result.invoices[0].id).toBe('q2-inv');
    expect(result.totals.invoicesNet).toBe(1000);
    expect(result.totals.invoicesVat).toBe(210);
  });

  it('marca rectificativas con isRectification y rectifies', () => {
    const result = buildTaxBreakdown({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices: [
        makeBreakdownInvoice({
          id: 'rect',
          number: 'A-100',
          issueDate: new Date(Date.UTC(2026, 4, 15)),
          lineNet: -200,
          vatRate: 21,
          rectifies: { number: 'A-50', series: 'A' },
          rectificationReason: 'POST_DISCOUNT',
        }),
      ],
      fixedCosts: [],
      variableCosts: [],
    });
    expect(result.invoices[0].isRectification).toBe(true);
    expect(result.invoices[0].rectifies).toEqual({ number: 'A-50', series: 'A' });
    expect(result.invoices[0].rectificationReason).toBe('POST_DISCOUNT');
    expect(result.invoices[0].subtotalNet).toBe(-200);
  });

  it('usa appliedAt para clasificar rectificativa MATERIAL_ERROR al Q correcto', () => {
    const result = buildTaxBreakdown({
      year: 2026,
      quarter: 1, // Q1
      criterion: 'ACCRUAL',
      invoices: [
        makeBreakdownInvoice({
          id: 'rect-mat',
          issueDate: new Date(Date.UTC(2026, 4, 20)), // Q2
          appliedAt: new Date(Date.UTC(2026, 0, 10)), // Q1 (motivo MATERIAL_ERROR)
          lineNet: -100,
          vatRate: 21,
          rectificationReason: 'MATERIAL_ERROR',
        }),
      ],
      fixedCosts: [],
      variableCosts: [],
    });
    expect(result.invoices).toHaveLength(1);
    expect(result.totals.invoicesNet).toBe(-100);
  });

  it('incluye FixedCost prorrateado por trimestre con vatRate explícito', () => {
    const result = buildTaxBreakdown({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices: [],
      fixedCosts: [
        {
          id: 'fc1',
          name: 'Alquiler oficina',
          amount: 500,
          vatRate: 0,
          frequency: 'MONTHLY',
          isActive: true,
          isInvestment: false,
        },
      ],
      variableCosts: [],
    });
    expect(result.costs).toHaveLength(1);
    expect(result.costs[0].name).toBe('Alquiler oficina');
    expect(result.costs[0].netInPeriod).toBe(1500); // 500 × 3 meses
    expect(result.costs[0].vatInPeriod).toBe(0);
    expect(result.costs[0].vatRate).toBe(0);
    expect(result.costs[0].origin).toBe('FIXED');
  });

  it('incluye VariableCost solo si la fecha cae en el periodo', () => {
    const result = buildTaxBreakdown({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices: [],
      fixedCosts: [],
      variableCosts: [
        {
          id: 'vc1',
          name: 'Compra material',
          amount: 121,
          quantity: 1,
          vatRate: 21,
          priceIncludesVat: true,
          isInvestment: false,
          date: new Date(Date.UTC(2026, 4, 5)), // Q2
        },
        {
          id: 'vc2',
          name: 'Q1 fuera',
          amount: 100,
          quantity: 1,
          vatRate: 21,
          priceIncludesVat: false,
          isInvestment: false,
          date: new Date(Date.UTC(2026, 2, 15)), // Q1 — fuera
        },
      ],
    });
    expect(result.costs).toHaveLength(1);
    expect(result.costs[0].id).toBe('vc1');
    expect(result.costs[0].netInPeriod).toBe(100);
    expect(result.costs[0].vatInPeriod).toBe(21);
  });

  it('excluye facturas VOIDED y DRAFT del breakdown ACCRUAL', () => {
    const result = buildTaxBreakdown({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices: [
        makeBreakdownInvoice({
          id: 'voided',
          status: 'VOIDED',
          issueDate: new Date(Date.UTC(2026, 4, 15)),
          lineNet: 1000,
          vatRate: 21,
        }),
        makeBreakdownInvoice({
          id: 'draft',
          status: 'DRAFT',
          issueDate: new Date(Date.UTC(2026, 4, 15)),
          lineNet: 500,
          vatRate: 21,
        }),
        makeBreakdownInvoice({
          id: 'ok',
          issueDate: new Date(Date.UTC(2026, 4, 15)),
          lineNet: 100,
          vatRate: 21,
        }),
      ],
      fixedCosts: [],
      variableCosts: [],
    });
    expect(result.invoices).toHaveLength(1);
    expect(result.invoices[0].id).toBe('ok');
  });

  it('CASH: prorratea por fracción cobrada en el periodo', () => {
    const inv = makeBreakdownInvoice({
      id: 'cash-inv',
      issueDate: new Date(Date.UTC(2026, 0, 15)), // emitida en Q1
      lineNet: 1000,
      vatRate: 21,
    });
    inv.transactions = [
      // 50% cobrado en Q2
      { paidAt: new Date(Date.UTC(2026, 4, 10)), amount: 605 },
    ];
    const result = buildTaxBreakdown({
      year: 2026,
      quarter: 2,
      criterion: 'CASH',
      invoices: [inv],
      fixedCosts: [],
      variableCosts: [],
    });
    expect(result.invoices).toHaveLength(1);
    expect(result.invoices[0].subtotalNet).toBe(500);
    expect(result.invoices[0].totalVat).toBe(105);
  });

  it('shape de period coincide con buildTaxSummary', () => {
    const result = buildTaxBreakdown({
      year: 2026,
      quarter: 2,
      criterion: 'ACCRUAL',
      invoices: [],
      fixedCosts: [],
      variableCosts: [],
    });
    expect(result.period).toEqual({
      year: 2026,
      quarter: 2,
      from: '2026-04-01T00:00:00.000Z',
      to: '2026-07-01T00:00:00.000Z',
      label: 'Q2 2026',
    });
  });
});
