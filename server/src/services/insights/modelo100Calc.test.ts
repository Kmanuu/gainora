import { describe, it, expect } from 'vitest';
import {
  progressiveTax,
  familyMinimum,
  calculateModelo100,
  TRAMOS_IRPF_2026,
  MINIMO_PERSONAL_2026,
} from './modelo100Calc.js';

describe('progressiveTax', () => {
  it('base 0 → cuota 0', () => {
    expect(progressiveTax(0).total).toBe(0);
  });

  it('base negativa → cuota 0', () => {
    expect(progressiveTax(-100).total).toBe(0);
  });

  it('base 10.000 € (sólo primer tramo 19%)', () => {
    const { total, marginalRate, breakdown } = progressiveTax(10000);
    expect(total).toBeCloseTo(1900, 2);
    expect(marginalRate).toBe(0.19);
    expect(breakdown).toHaveLength(1);
  });

  it('base 20.000 € (cae al final del 2º tramo)', () => {
    // 12.450 * 0.19 = 2365.50
    // (20.000 - 12.450) * 0.24 = 7.550 * 0.24 = 1812.00
    // total = 4177.50
    expect(progressiveTax(20000).total).toBeCloseTo(4177.5, 2);
    expect(progressiveTax(20000).marginalRate).toBe(0.24);
  });

  it('base 50.000 € — desglose con 4 tramos', () => {
    // 12450*0.19 + (20200-12450)*0.24 + (35200-20200)*0.30 + (50000-35200)*0.37
    // = 2365.50 + 1860.00 + 4500.00 + 5476.00 = 14201.50
    const { total, breakdown, marginalRate } = progressiveTax(50000);
    expect(total).toBeCloseTo(14201.5, 1);
    expect(breakdown).toHaveLength(4);
    expect(marginalRate).toBe(0.37);
  });

  it('base 400.000 € usa los 6 tramos', () => {
    const r = progressiveTax(400000);
    expect(r.breakdown).toHaveLength(6);
    expect(r.marginalRate).toBe(0.47);
  });

  it('TRAMOS exportados son los oficiales 2026', () => {
    expect(TRAMOS_IRPF_2026[0]!.upTo).toBe(12450);
    expect(TRAMOS_IRPF_2026[0]!.rate).toBe(0.19);
    expect(TRAMOS_IRPF_2026[TRAMOS_IRPF_2026.length - 1]!.upTo).toBeNull();
    expect(TRAMOS_IRPF_2026[TRAMOS_IRPF_2026.length - 1]!.rate).toBe(0.47);
  });
});

describe('familyMinimum', () => {
  it('sin hijos → 0', () => {
    expect(familyMinimum(0)).toBe(0);
  });
  it('1 hijo → 2.400 €', () => {
    expect(familyMinimum(1)).toBe(2400);
  });
  it('2 hijos → 2.400 + 2.700 = 5.100 €', () => {
    expect(familyMinimum(2)).toBe(5100);
  });
  it('3 hijos → 2.400 + 2.700 + 4.000 = 9.100 €', () => {
    expect(familyMinimum(3)).toBe(9100);
  });
  it('5 hijos → 4º y 5º a 4.500 c/u', () => {
    // 2400 + 2700 + 4000 + 4500 + 4500 = 18100
    expect(familyMinimum(5)).toBe(18100);
  });
});

describe('calculateModelo100', () => {
  it('autónomo medio, sin hijos, sin retenciones', () => {
    const r = calculateModelo100({
      grossIncome: 35000,
      deductibleExpenses: 5000,
      withholdingsReceived: 0,
      paymentsOnAccount: 0,
    });
    expect(r.netIncome).toBe(30000);
    expect(r.personalAllowance).toBe(MINIMO_PERSONAL_2026); // 5550
    expect(r.taxableBase).toBe(24450); // 30000 - 5550
    // 12450 * 0.19 + (20200-12450) * 0.24 + (24450-20200) * 0.30
    // 2365.50 + 1860.00 + 1275.00 = 5500.50
    expect(r.grossTaxLiability).toBeCloseTo(5500.5, 1);
    expect(r.differential).toBeCloseTo(5500.5, 1);
    expect(r.outcome).toBe('TO_PAY');
    expect(r.marginalRate).toBe(0.3);
  });

  it('autónomo con retenciones del 15% le devuelven', () => {
    // 30.000 € ingresos − 15% retención = 4.500 € retenido
    const r = calculateModelo100({
      grossIncome: 30000,
      deductibleExpenses: 6000,
      withholdingsReceived: 4500,
      paymentsOnAccount: 0,
    });
    // neto 24.000, personal 5550, base 18450
    // 12450 * 0.19 + (18450 - 12450) * 0.24 = 2365.50 + 1440.00 = 3805.50
    // diferencial = 3805.50 - 4500.00 = -694.50 → TO_REFUND
    expect(r.differential).toBeCloseTo(-694.5, 1);
    expect(r.outcome).toBe('TO_REFUND');
  });

  it('con 2 hijos → más mínimo familiar', () => {
    const sinHijos = calculateModelo100({
      grossIncome: 40000,
      deductibleExpenses: 5000,
      withholdingsReceived: 0,
      paymentsOnAccount: 0,
    });
    const conHijos = calculateModelo100({
      grossIncome: 40000,
      deductibleExpenses: 5000,
      withholdingsReceived: 0,
      paymentsOnAccount: 0,
      numChildren: 2,
    });
    // Mínimo familiar 2 hijos = 5100 €
    expect(conHijos.personalAllowance).toBe(MINIMO_PERSONAL_2026 + 5100);
    expect(conHijos.taxableBase).toBeLessThan(sinHijos.taxableBase);
    expect(conHijos.grossTaxLiability).toBeLessThan(sinHijos.grossTaxLiability);
  });

  it('mayor de 65 → bonus 1.150 €', () => {
    const r = calculateModelo100({
      grossIncome: 20000,
      deductibleExpenses: 2000,
      withholdingsReceived: 0,
      paymentsOnAccount: 0,
      ageYears: 70,
    });
    expect(r.personalAllowance).toBe(MINIMO_PERSONAL_2026 + 1150);
  });

  it('base liquidable nunca negativa', () => {
    const r = calculateModelo100({
      grossIncome: 4000,
      deductibleExpenses: 1000,
      withholdingsReceived: 0,
      paymentsOnAccount: 0,
    });
    // neto 3000 < mínimo 5550 → base = 0
    expect(r.taxableBase).toBe(0);
    expect(r.grossTaxLiability).toBe(0);
    expect(r.outcome).toBe('NEUTRAL');
  });

  it('diferencial neutral cuando retenciones igualan cuota', () => {
    const r = calculateModelo100({
      grossIncome: 20000,
      deductibleExpenses: 5000,
      withholdingsReceived: 0,
      paymentsOnAccount: 0,
    });
    const exactWithholding = r.netTaxLiability;
    const r2 = calculateModelo100({
      grossIncome: 20000,
      deductibleExpenses: 5000,
      withholdingsReceived: exactWithholding,
      paymentsOnAccount: 0,
    });
    expect(r2.outcome).toBe('NEUTRAL');
    expect(Math.abs(r2.differential)).toBeLessThan(0.01);
  });

  it('humanMessage menciona "pagar" cuando outcome TO_PAY', () => {
    const r = calculateModelo100({
      grossIncome: 40000,
      deductibleExpenses: 3000,
      withholdingsReceived: 0,
      paymentsOnAccount: 0,
    });
    expect(r.outcome).toBe('TO_PAY');
    expect(r.humanMessage.toLowerCase()).toContain('pagar');
    expect(r.humanMessage).toContain('30 de junio');
  });

  it('humanMessage menciona "devolver" cuando outcome TO_REFUND', () => {
    const r = calculateModelo100({
      grossIncome: 30000,
      deductibleExpenses: 6000,
      withholdingsReceived: 4500,
      paymentsOnAccount: 0,
    });
    expect(r.humanMessage.toLowerCase()).toContain('devolver');
  });

  it('breakdown suma exacta a grossTaxLiability', () => {
    const r = calculateModelo100({
      grossIncome: 70000,
      deductibleExpenses: 10000,
      withholdingsReceived: 0,
      paymentsOnAccount: 0,
    });
    const sum = r.bracketBreakdown.reduce((a, b) => a + b.quota, 0);
    expect(sum).toBeCloseTo(r.grossTaxLiability, 1);
  });

  it('tipo efectivo siempre <= marginal', () => {
    const r = calculateModelo100({
      grossIncome: 50000,
      deductibleExpenses: 5000,
      withholdingsReceived: 0,
      paymentsOnAccount: 0,
    });
    expect(r.effectiveRate).toBeLessThanOrEqual(r.marginalRate);
  });
});
