import { describe, it, expect } from 'vitest';
import { compareTaxYears, type AnnualTaxSnapshot } from './taxYearComparator.js';

const base2025: AnnualTaxSnapshot = {
  year: 2025,
  totalRevenue: 50000,
  totalDeductibleExpenses: 10000,
  totalVatCharged: 10500,
  totalVatPaid: 2100,
  totalIrpfWithheld: 7500,
  numInvoices: 40,
  numClients: 10,
};

describe('compareTaxYears', () => {
  it('idénticos → delta 0', () => {
    const r = compareTaxYears({ ...base2025, year: 2026 }, base2025);
    expect(r.revenue.deltaPct).toBe(0);
    expect(r.flags).toHaveLength(0);
  });

  it('caída ingresos 30% → flag REVENUE_DROP danger', () => {
    const r = compareTaxYears({ ...base2025, year: 2026, totalRevenue: 30000 }, base2025);
    expect(r.revenue.deltaPct).toBeLessThan(-25);
    expect(r.flags.some((f) => f.code === 'REVENUE_DROP')).toBe(true);
  });

  it('gastos +50% → flag EXPENSES_SPIKE', () => {
    const r = compareTaxYears(
      { ...base2025, year: 2026, totalDeductibleExpenses: 20000 },
      base2025,
    );
    expect(r.expenses.deltaPct).toBeGreaterThanOrEqual(50);
    expect(r.flags.some((f) => f.code === 'EXPENSES_SPIKE')).toBe(true);
  });

  it('IRPF retenido desaparece → flag IRPF_DISAPPEARED', () => {
    const r = compareTaxYears({ ...base2025, year: 2026, totalIrpfWithheld: 0 }, base2025);
    expect(r.flags.some((f) => f.code === 'IRPF_DISAPPEARED')).toBe(true);
  });

  it('concentración cliente: menos facturas, mismos ingresos', () => {
    const r = compareTaxYears(
      { ...base2025, year: 2026, numInvoices: 15, totalRevenue: 50000 },
      base2025,
    );
    expect(r.flags.some((f) => f.code === 'CLIENT_CONCENTRATION')).toBe(true);
  });

  it('netIncome calculado correctamente', () => {
    const r = compareTaxYears({ ...base2025, year: 2026 }, base2025);
    expect(r.netIncome.current).toBe(40000);
    expect(r.netIncome.previous).toBe(40000);
  });

  it('vatNet refleja diferencia', () => {
    const r = compareTaxYears({ ...base2025, year: 2026 }, base2025);
    expect(r.vatNet.current).toBe(8400);
  });

  it('pct positivo si crece', () => {
    const r = compareTaxYears({ ...base2025, year: 2026, totalRevenue: 75000 }, base2025);
    expect(r.revenue.deltaPct).toBe(50);
  });

  it('crecimientos invoicesGrowth y clientsGrowth', () => {
    const r = compareTaxYears(
      { ...base2025, year: 2026, numInvoices: 50, numClients: 15 },
      base2025,
    );
    expect(r.invoicesGrowth).toBe(10);
    expect(r.clientsGrowth).toBe(5);
  });
});
