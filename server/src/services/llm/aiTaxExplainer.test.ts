import { describe, it, expect, vi, beforeEach } from 'vitest';
import { explainTaxSummary } from './aiTaxExplainer.js';
import type { TaxSummaryData } from '../taxSummaryService.js';

vi.mock('./provider.js', () => ({
  complete: vi.fn().mockResolvedValue({
    text: '',
    tokensIn: 0,
    tokensOut: 0,
    model: 'mock',
    isMock: true,
  }),
}));

function makeSummary(overrides?: Partial<TaxSummaryData>): TaxSummaryData {
  return {
    period: { year: 2026, quarter: 2, from: '2026-04-01', to: '2026-06-30', label: '2T 2026' },
    criterion: 'ACCRUAL',
    invoices: {
      count: 5,
      totalNet: 10000,
      totalVat: 2100,
      totalIrpf: 1500,
      totalGross: 10600,
      byVatRate: [{ rate: 21, base: 10000, vat: 2100 }],
      domesticByVatRate: [{ rate: 21, base: 10000, vat: 2100 }],
      surchargeByRate: [],
      intraCommunity: { base: 0, vat: 0 },
      exportNet: 0,
      totalSurcharge: 0,
    },
    deductibleExpenses: {
      fixedNet: 800,
      fixedVat: 168,
      varNet: 200,
      varVat: 42,
      totalNet: 1000,
      totalVat: 210,
      currentNet: 1000,
      currentVat: 210,
      investmentNet: 0,
      investmentVat: 0,
    },
    model303: {
      vatRepercutido: 2100,
      vatSoportado: 210,
      compensationApplied: 0,
      result: 1890,
      carryForwardCompensation: 0,
      status: 'TO_PAY',
    },
    model130: {
      grossProfit: 9000,
      irpfRetenido: 1500,
      ytdNet: 20000,
      ytdDeductibleNet: 2000,
      ytdProfit: 18000,
      ytdIrpfRetenido: 2700,
      previousPayments: 500,
      previousPaymentsOverridden: false,
      estimate: 700,
      mayBeExempt: false,
      mayBeExemptBasis: 'PREV_YEAR',
    },
    monthsBreakdown: [],
    ...overrides,
  };
}

describe('explainTaxSummary', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns a result with the correct quarter label', async () => {
    const result = await explainTaxSummary(makeSummary(), 'Acme SL', 'PRO');
    expect(result.quarterLabel).toBe('2T 2026');
  });

  it('returns sections array with items', async () => {
    const result = await explainTaxSummary(makeSummary(), 'Acme SL', 'PRO');
    expect(result.sections.length).toBeGreaterThan(0);
    for (const s of result.sections) {
      expect(s).toHaveProperty('section');
      expect(s).toHaveProperty('title');
      expect(s).toHaveProperty('body');
      expect(s).toHaveProperty('tone');
    }
  });

  it('includes 303 section when TO_PAY', async () => {
    const result = await explainTaxSummary(makeSummary(), 'Acme SL', 'PRO');
    const s303 = result.sections.find((s) => s.section === '303');
    expect(s303).toBeDefined();
    expect(s303!.title).toMatch(/303/);
    expect(s303!.tone).toMatch(/info|warning/);
  });

  it('shows TO_COMPENSATE as success tone', async () => {
    const data = makeSummary({
      model303: {
        vatRepercutido: 100,
        vatSoportado: 500,
        compensationApplied: 0,
        result: -400,
        carryForwardCompensation: 400,
        status: 'TO_COMPENSATE',
      },
    });
    const result = await explainTaxSummary(data, 'Acme SL', 'PRO');
    const s303 = result.sections.find((s) => s.section === '303');
    expect(s303!.tone).toBe('success');
  });

  it('includes 130 exempt section when mayBeExempt', async () => {
    const data = makeSummary({
      model130: {
        grossProfit: 9000,
        irpfRetenido: 1500,
        ytdNet: 20000,
        ytdDeductibleNet: 2000,
        ytdProfit: 18000,
        ytdIrpfRetenido: 2700,
        previousPayments: 500,
        previousPaymentsOverridden: false,
        estimate: 0,
        mayBeExempt: true,
        mayBeExemptBasis: 'PREV_YEAR',
      },
    });
    const result = await explainTaxSummary(data, 'Acme SL', 'PRO');
    const s130 = result.sections.find((s) => s.section === '130');
    expect(s130!.tone).toBe('success');
    expect(s130!.body).toMatch(/Art\. 109\.2/);
  });

  it('flags deduccion ratio bajo as action tone', async () => {
    const data = makeSummary({
      deductibleExpenses: {
        fixedNet: 100,
        fixedVat: 21,
        varNet: 50,
        varVat: 10.5,
        totalNet: 150,
        totalVat: 31.5,
        currentNet: 150,
        currentVat: 31.5,
        investmentNet: 0,
        investmentVat: 0,
      },
    });
    const result = await explainTaxSummary(data, 'Acme SL', 'PRO');
    const deducSec = result.sections.find((s) => s.section === 'deducibles');
    expect(deducSec).toBeDefined();
    expect(deducSec!.tone).toBe('action');
  });

  it('flags intra-community operations', async () => {
    const data = makeSummary({
      invoices: {
        count: 3,
        totalNet: 5000,
        totalVat: 0,
        totalIrpf: 0,
        totalGross: 5000,
        byVatRate: [],
        domesticByVatRate: [],
        surchargeByRate: [],
        intraCommunity: { base: 3000, vat: 0 },
        exportNet: 0,
        totalSurcharge: 0,
      },
    });
    const result = await explainTaxSummary(data, 'Acme SL', 'PRO');
    const intlSec = result.sections.find((s) => s.section === 'internacional');
    expect(intlSec).toBeDefined();
    expect(intlSec!.body).toMatch(/349/);
  });

  it('keyTakeaway is non-empty string', async () => {
    const result = await explainTaxSummary(makeSummary(), 'Acme SL', 'PRO');
    expect(typeof result.keyTakeaway).toBe('string');
    expect(result.keyTakeaway.length).toBeGreaterThan(5);
  });

  it('isMock is true when provider returns mock', async () => {
    const result = await explainTaxSummary(makeSummary(), 'Acme SL', 'PRO');
    expect(result.isMock).toBe(true);
  });
});
