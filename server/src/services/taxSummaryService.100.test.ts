// ============================================================================
// taxSummaryService.100.test.ts — Modelo 100 INDICATIVO del IRPF anual
// ============================================================================

import { describe, it, expect } from 'vitest';
import { buildModel100, type Model100Input } from './taxSummaryService.js';

function base(overrides: Partial<Model100Input> = {}): Model100Input {
  return {
    year: 2026,
    netIncome: 30000,
    deductibleExpenses: 8000,
    irpfWithheld: 3000,
    previousQuarterlyPayments: 1500,
    ...overrides,
  };
}

describe('buildModel100 — flag de indicativo siempre presente', () => {
  it('isIndicative es true', () => {
    const out = buildModel100(base());
    expect(out.isIndicative).toBe(true);
  });

  it('indicativeNote menciona que NO sustituye el borrador AEAT', () => {
    const out = buildModel100(base());
    expect(out.indicativeNote).toMatch(/NO sustituye/i);
    expect(out.indicativeNote).toMatch(/AEAT/);
  });
});

describe('buildModel100 — tramos progresivos 2024', () => {
  it('netProfit de 5000€ (todo en tramo 19%): tax = 950€', () => {
    const out = buildModel100({
      year: 2026,
      netIncome: 5000,
      deductibleExpenses: 0,
      irpfWithheld: 0,
      previousQuarterlyPayments: 0,
    });
    expect(out.netProfit).toBe(5000);
    expect(out.totalTax).toBe(950); // 5000 × 19%
    expect(out.brackets).toHaveLength(1);
    expect(out.brackets[0]?.rate).toBe(19);
  });

  it('netProfit de 15000€: 12450@19% + 2550@24% = 2365,5 + 612 = 2977,50€', () => {
    const out = buildModel100({
      year: 2026,
      netIncome: 15000,
      deductibleExpenses: 0,
      irpfWithheld: 0,
      previousQuarterlyPayments: 0,
    });
    expect(out.netProfit).toBe(15000);
    expect(out.brackets).toHaveLength(2);
    expect(out.brackets[0]?.taxFromBracket).toBe(2365.5); // 12450 × 19%
    expect(out.brackets[1]?.amountInBracket).toBe(2550);
    expect(out.brackets[1]?.taxFromBracket).toBe(612); // 2550 × 24%
    expect(out.totalTax).toBe(2977.5);
  });

  it('netProfit de 50000€: cubre tramos 1,2,3,4', () => {
    const out = buildModel100({
      year: 2026,
      netIncome: 50000,
      deductibleExpenses: 0,
      irpfWithheld: 0,
      previousQuarterlyPayments: 0,
    });
    expect(out.brackets).toHaveLength(4);
    // 12450@19% + 7750@24% + 15000@30% + 14800@37%
    // = 2365.5 + 1860 + 4500 + 5476 = 14201.50
    expect(out.totalTax).toBe(14201.5);
  });

  it('netProfit de 400000€: alcanza el tramo del 47%', () => {
    const out = buildModel100({
      year: 2026,
      netIncome: 400000,
      deductibleExpenses: 0,
      irpfWithheld: 0,
      previousQuarterlyPayments: 0,
    });
    expect(out.brackets).toHaveLength(6);
    expect(out.brackets[5]?.rate).toBe(47);
    // 100000 × 47% = 47000 en el último tramo
    expect(out.brackets[5]?.amountInBracket).toBe(100000);
    expect(out.brackets[5]?.taxFromBracket).toBe(47000);
  });
});

describe('buildModel100 — resultado final', () => {
  it('TO_PAY si totalTax > totalPrepaid', () => {
    const out = buildModel100({
      year: 2026,
      netIncome: 30000,
      deductibleExpenses: 0,
      irpfWithheld: 500,
      previousQuarterlyPayments: 500,
    });
    // 30000 = 12450@19 + 7750@24 + 9800@30 = 2365.5 + 1860 + 2940 = 7165.5
    expect(out.totalTax).toBe(7165.5);
    expect(out.totalPrepaid).toBe(1000);
    expect(out.result).toBe(6165.5);
    expect(out.status).toBe('TO_PAY');
  });

  it('TO_REFUND si totalTax < totalPrepaid', () => {
    const out = buildModel100({
      year: 2026,
      netIncome: 10000,
      deductibleExpenses: 0,
      irpfWithheld: 3000,
      previousQuarterlyPayments: 0,
    });
    // 10000 × 19% = 1900
    expect(out.totalTax).toBe(1900);
    expect(out.totalPrepaid).toBe(3000);
    expect(out.result).toBe(-1100);
    expect(out.status).toBe('TO_REFUND');
  });

  it('totalPrepaid suma retenciones + pagos fraccionados', () => {
    const out = buildModel100(base());
    expect(out.totalPrepaid).toBe(4500); // 3000 + 1500
  });
});

describe('buildModel100 — rendimiento neto ≤ 0', () => {
  it('si los gastos superan los ingresos, totalTax = 0 y devolución total', () => {
    const out = buildModel100({
      year: 2026,
      netIncome: 5000,
      deductibleExpenses: 8000,
      irpfWithheld: 750,
      previousQuarterlyPayments: 200,
    });
    expect(out.netProfit).toBe(-3000);
    expect(out.totalTax).toBe(0);
    expect(out.brackets).toEqual([]);
    expect(out.result).toBe(-950); // todo a devolver
    expect(out.status).toBe('TO_REFUND');
  });

  it('si rendimiento es 0 exacto y no hubo retenciones → TO_PAY con result=0', () => {
    const out = buildModel100({
      year: 2026,
      netIncome: 5000,
      deductibleExpenses: 5000,
      irpfWithheld: 0,
      previousQuarterlyPayments: 0,
    });
    expect(out.netProfit).toBe(0);
    expect(out.totalTax).toBe(0);
    expect(out.totalPrepaid).toBe(0);
    expect(out.result).toBe(0);
    expect(out.status).toBe('TO_PAY');
  });
});

describe('buildModel100 — netProfit redondeado a 2 decimales', () => {
  it('netIncome con 3 decimales se redondea correctamente', () => {
    const out = buildModel100({
      year: 2026,
      netIncome: 12450.005,
      deductibleExpenses: 0,
      irpfWithheld: 0,
      previousQuarterlyPayments: 0,
    });
    // Por float, 12450.005 puede ser 12450.00 o 12450.01.
    expect([12450, 12450.01]).toContain(out.netProfit);
  });
});
