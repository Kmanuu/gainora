import { describe, it, expect } from 'vitest';
import {
  ruleNewAutonomoIrpfReduced,
  ruleClientConcentration,
  ruleRecurringExpenseWithoutContract,
  ruleInconsistentVatRate,
  ruleOverdueInvoices,
  ruleConsiderCashCriterion,
  detectOpportunities,
  type TenantSnapshot,
} from './fiscalOpportunities';

function emptySnapshot(): TenantSnapshot {
  return {
    freelanceStartYear: null,
    currentIrpfRate: null,
    incomeByClient: new Map(),
    totalIncomeYear: 0,
    recurringExpenseProviders: new Map(),
    vatRatesByConcept: new Map(),
    overdueInvoices: [],
    currentYear: 2026,
  };
}

describe('ruleNewAutonomoIrpfReduced', () => {
  it('detecta nuevo autónomo <3 años al 15%', () => {
    const s = emptySnapshot();
    s.freelanceStartYear = 2025;
    s.currentIrpfRate = 0.15;
    const out = ruleNewAutonomoIrpfReduced(s);
    expect(out).toHaveLength(1);
    expect(out[0]!.severity).toBe('warning');
    expect(out[0]!.ruleId).toBe('new-autonomo-irpf-reduced');
    expect(out[0]!.metadata?.suggestedRate).toBe(0.07);
  });

  it('no dispara si lleva >=3 años', () => {
    const s = emptySnapshot();
    s.freelanceStartYear = 2020;
    s.currentIrpfRate = 0.15;
    expect(ruleNewAutonomoIrpfReduced(s)).toHaveLength(0);
  });

  it('no dispara si ya retiene al 7%', () => {
    const s = emptySnapshot();
    s.freelanceStartYear = 2025;
    s.currentIrpfRate = 0.07;
    expect(ruleNewAutonomoIrpfReduced(s)).toHaveLength(0);
  });

  it('no dispara sin freelanceStartYear', () => {
    const s = emptySnapshot();
    s.currentIrpfRate = 0.15;
    expect(ruleNewAutonomoIrpfReduced(s)).toHaveLength(0);
  });
});

describe('ruleClientConcentration', () => {
  it('detecta cliente >70%', () => {
    const s = emptySnapshot();
    s.totalIncomeYear = 50000;
    s.incomeByClient = new Map([
      ['cli-A', 40000],
      ['cli-B', 10000],
    ]);
    const out = ruleClientConcentration(s);
    expect(out).toHaveLength(1);
    expect(out[0]!.metadata?.clientId).toBe('cli-A');
  });

  it('70% exacto NO dispara (umbral estricto >70%)', () => {
    const s = emptySnapshot();
    s.totalIncomeYear = 10000;
    s.incomeByClient = new Map([['cli-A', 7000]]);
    expect(ruleClientConcentration(s)).toHaveLength(0);
  });

  it('no dispara si ingresos totales = 0', () => {
    const s = emptySnapshot();
    s.incomeByClient = new Map([['cli-A', 100]]);
    expect(ruleClientConcentration(s)).toHaveLength(0);
  });

  it('puede disparar para múltiples clientes', () => {
    const s = emptySnapshot();
    s.totalIncomeYear = 100;
    s.incomeByClient = new Map([
      ['A', 80],
      ['B', 80],
    ]);
    const out = ruleClientConcentration(s);
    expect(out).toHaveLength(2);
  });
});

describe('ruleRecurringExpenseWithoutContract', () => {
  it('dispara si >=3 meses sin contrato', () => {
    const s = emptySnapshot();
    s.recurringExpenseProviders = new Map([['prov-1', { months: 5, hasContract: false }]]);
    expect(ruleRecurringExpenseWithoutContract(s)).toHaveLength(1);
  });

  it('no dispara con contrato', () => {
    const s = emptySnapshot();
    s.recurringExpenseProviders = new Map([['prov-1', { months: 12, hasContract: true }]]);
    expect(ruleRecurringExpenseWithoutContract(s)).toHaveLength(0);
  });

  it('no dispara con <3 meses', () => {
    const s = emptySnapshot();
    s.recurringExpenseProviders = new Map([['prov-1', { months: 2, hasContract: false }]]);
    expect(ruleRecurringExpenseWithoutContract(s)).toHaveLength(0);
  });
});

describe('ruleInconsistentVatRate', () => {
  it('dispara si mismo concepto tiene >1 tipos', () => {
    const s = emptySnapshot();
    s.vatRatesByConcept = new Map([['Hora consultoría', new Set([21, 10])]]);
    const out = ruleInconsistentVatRate(s);
    expect(out).toHaveLength(1);
    expect(out[0]!.title).toContain('Hora consultoría');
  });

  it('no dispara con tipo único', () => {
    const s = emptySnapshot();
    s.vatRatesByConcept = new Map([['X', new Set([21])]]);
    expect(ruleInconsistentVatRate(s)).toHaveLength(0);
  });
});

describe('ruleOverdueInvoices', () => {
  it('dispara para facturas >60 días', () => {
    const s = emptySnapshot();
    s.overdueInvoices = [{ invoiceNumber: 'A001', daysOverdue: 65, amount: 1000 }];
    const out = ruleOverdueInvoices(s);
    expect(out).toHaveLength(1);
    expect(out[0]!.severity).toBe('warning');
  });

  it('eleva a critical si >90 días', () => {
    const s = emptySnapshot();
    s.overdueInvoices = [{ invoiceNumber: 'A001', daysOverdue: 100, amount: 1000 }];
    expect(ruleOverdueInvoices(s)[0]!.severity).toBe('critical');
  });

  it('no dispara para <=60 días', () => {
    const s = emptySnapshot();
    s.overdueInvoices = [
      { invoiceNumber: 'A001', daysOverdue: 60, amount: 1000 },
      { invoiceNumber: 'A002', daysOverdue: 30, amount: 500 },
    ];
    expect(ruleOverdueInvoices(s)).toHaveLength(0);
  });
});

describe('ruleConsiderCashCriterion', () => {
  it('dispara si >=3 facturas vencidas y >3000€', () => {
    const s = emptySnapshot();
    s.overdueInvoices = [
      { invoiceNumber: 'A', daysOverdue: 65, amount: 1200 },
      { invoiceNumber: 'B', daysOverdue: 70, amount: 1500 },
      { invoiceNumber: 'C', daysOverdue: 85, amount: 800 },
    ];
    expect(ruleConsiderCashCriterion(s)).toHaveLength(1);
  });

  it('no dispara con <3 facturas', () => {
    const s = emptySnapshot();
    s.overdueInvoices = [{ invoiceNumber: 'A', daysOverdue: 65, amount: 5000 }];
    expect(ruleConsiderCashCriterion(s)).toHaveLength(0);
  });

  it('no dispara con monto bajo', () => {
    const s = emptySnapshot();
    s.overdueInvoices = [
      { invoiceNumber: 'A', daysOverdue: 65, amount: 100 },
      { invoiceNumber: 'B', daysOverdue: 70, amount: 200 },
      { invoiceNumber: 'C', daysOverdue: 85, amount: 300 },
    ];
    expect(ruleConsiderCashCriterion(s)).toHaveLength(0);
  });
});

describe('detectOpportunities — orquestador', () => {
  it('snapshot vacío devuelve sin insights', () => {
    expect(detectOpportunities(emptySnapshot())).toEqual([]);
  });

  it('ordena por severity: critical → warning → info', () => {
    const s = emptySnapshot();
    s.freelanceStartYear = 2025; // warning
    s.currentIrpfRate = 0.15;
    s.overdueInvoices = [
      { invoiceNumber: 'A', daysOverdue: 100, amount: 1000 }, // critical
      { invoiceNumber: 'B', daysOverdue: 65, amount: 500 }, // warning
      { invoiceNumber: 'C', daysOverdue: 70, amount: 2000 }, // warning + cash criterion (info)
      { invoiceNumber: 'D', daysOverdue: 80, amount: 1500 }, // warning
    ];
    const out = detectOpportunities(s);
    const severities = out.map((i) => i.severity);
    // critical primero
    expect(severities[0]).toBe('critical');
    // info al final
    expect(severities[severities.length - 1]).toBe('info');
  });

  it('combina varias reglas correctamente', () => {
    const s = emptySnapshot();
    s.freelanceStartYear = 2024;
    s.currentIrpfRate = 0.15;
    s.totalIncomeYear = 30000;
    s.incomeByClient = new Map([['cli-A', 25000]]);
    s.vatRatesByConcept = new Map([['concepto', new Set([21, 10])]]);
    const out = detectOpportunities(s);
    expect(out.length).toBeGreaterThanOrEqual(3);
    const ids = out.map((i) => i.ruleId);
    expect(ids).toContain('new-autonomo-irpf-reduced');
    expect(ids).toContain('client-concentration-trade');
    expect(ids).toContain('inconsistent-vat-rate');
  });
});
