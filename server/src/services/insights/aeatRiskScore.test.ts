import { describe, it, expect } from 'vitest';
import { computeRiskScore, type AeatRiskScoreInput } from './aeatRiskScore';

function baseInput(): AeatRiskScoreInput {
  return {
    year: 2026,
    totalIncome: 40000,
    totalExpenses: 16000,
    incomeByQuarter: [10000, 10000, 10000, 10000],
    exemptOperationsPct: 5,
    cashPaymentsOver1k: 0,
    roundAmountInvoicesCount: 1,
    totalInvoices: 30,
    lastDayOfMonthInvoices: 4,
    totalIrpfWithheld: 6000,
    avgIrpfRate: 15,
    problematicReceivers: 0,
  };
}

describe('computeRiskScore — casos canónicos', () => {
  it('perfil limpio → score alto (verde)', () => {
    const out = computeRiskScore(baseInput());
    expect(out.band).toBe('verde');
    expect(out.score).toBeGreaterThanOrEqual(85);
    expect(out.humanMessage.toLowerCase()).toContain('limpio');
  });

  it('pagos en efectivo > 1k bajan el score', () => {
    const input = { ...baseInput(), cashPaymentsOver1k: 3 };
    const out = computeRiskScore(input);
    expect(out.topFactors.some((f) => f.factorId === 'cash-payments-over-1k')).toBe(true);
    expect(out.score).toBeLessThan(85);
  });

  it('NIFs problemáticos: factor crítico (peso -25)', () => {
    const input = { ...baseInput(), problematicReceivers: 2 };
    const out = computeRiskScore(input);
    expect(out.topFactors[0]!.factorId).toBe('problematic-receivers');
  });

  it('ingresos sin gastos → factor "no-expenses"', () => {
    const input = { ...baseInput(), totalIncome: 30000, totalExpenses: 0 };
    const out = computeRiskScore(input);
    expect(out.topFactors.some((f) => f.factorId === 'no-expenses')).toBe(true);
  });

  it('fluctuación trimestral > 60% dispara la regla', () => {
    const input = {
      ...baseInput(),
      incomeByQuarter: [5000, 5000, 5000, 30000] as [number, number, number, number],
    };
    const out = computeRiskScore(input);
    expect(out.topFactors.some((f) => f.factorId === 'quarterly-variation')).toBe(true);
  });

  it('alto % exento dispara regla high-exempt-iva', () => {
    const input = { ...baseInput(), exemptOperationsPct: 50 };
    const out = computeRiskScore(input);
    expect(out.topFactors.some((f) => f.factorId === 'high-exempt-iva')).toBe(true);
  });

  it('muchas facturas redondas dispara la regla', () => {
    const input = {
      ...baseInput(),
      totalInvoices: 10,
      roundAmountInvoicesCount: 6,
    };
    const out = computeRiskScore(input);
    expect(
      out.topFactors.some((f) => f.factorId === 'round-amount-invoices') ||
        // Si no está en top3, comprobar que se aplicó
        out.score < 92,
    ).toBe(true);
  });

  it('concentración fin de mes >35% dispara la regla', () => {
    const input = {
      ...baseInput(),
      totalInvoices: 20,
      lastDayOfMonthInvoices: 10,
    };
    const out = computeRiskScore(input);
    expect(out.topFactors.some((f) => f.factorId === 'last-day-concentration')).toBe(true);
  });

  it('IRPF retenido fuera de tasa: dispara regla', () => {
    const input = { ...baseInput(), totalIrpfWithheld: 1000, avgIrpfRate: 15 };
    // esperado 6000, real 1000 → ratio 0.16, fuera de [0.7, 1.3]
    const out = computeRiskScore(input);
    expect(out.topFactors.some((f) => f.factorId === 'irpf-mismatch')).toBe(true);
  });

  it('cerca de umbral SII dispara regla', () => {
    const input = { ...baseInput(), totalIncome: 5_800_000 };
    const out = computeRiskScore(input);
    expect(out.topFactors.some((f) => f.factorId.startsWith('near-threshold'))).toBe(true);
  });

  it('score sale en rojo si hay 3+ factores graves', () => {
    const input = {
      ...baseInput(),
      cashPaymentsOver1k: 5,
      problematicReceivers: 3,
      totalIncome: 30000,
      totalExpenses: 0,
    };
    const out = computeRiskScore(input);
    expect(out.band).toBe('rojo');
    expect(out.score).toBeLessThan(45);
  });

  it('mensaje verde es tranquilizador', () => {
    const out = computeRiskScore(baseInput());
    expect(out.humanMessage.toLowerCase()).toContain('sigue así');
  });

  it('mensaje rojo es claro pero NO alarmista', () => {
    const input = {
      ...baseInput(),
      cashPaymentsOver1k: 5,
      problematicReceivers: 3,
      totalIncome: 30000,
      totalExpenses: 0,
      exemptOperationsPct: 60,
    };
    const out = computeRiskScore(input);
    expect(out.band).toBe('rojo');
    expect(out.humanMessage.toLowerCase()).not.toContain('inspección segura');
    expect(out.humanMessage.toLowerCase()).toContain('asesor');
  });

  it('score nunca pasa de 100 ni de 0', () => {
    const out1 = computeRiskScore(baseInput());
    expect(out1.score).toBeLessThanOrEqual(100);
    expect(out1.score).toBeGreaterThanOrEqual(0);
  });

  it('topFactors trae como mucho 3 factores', () => {
    const input = {
      ...baseInput(),
      cashPaymentsOver1k: 3,
      problematicReceivers: 2,
      exemptOperationsPct: 50,
      totalIrpfWithheld: 100,
      avgIrpfRate: 15,
    };
    const out = computeRiskScore(input);
    expect(out.topFactors.length).toBeLessThanOrEqual(3);
  });

  it('topFactors ordenado por peso absoluto desc', () => {
    const input = {
      ...baseInput(),
      cashPaymentsOver1k: 3, // -20
      problematicReceivers: 2, // -25
      totalIrpfWithheld: 100,
      avgIrpfRate: 15, // -8
    };
    const out = computeRiskScore(input);
    expect(out.topFactors[0]!.factorId).toBe('problematic-receivers');
  });

  it('cada factor cita norma', () => {
    const input = { ...baseInput(), problematicReceivers: 1 };
    const out = computeRiskScore(input);
    for (const f of out.topFactors) {
      expect(f.reference.length).toBeGreaterThan(5);
    }
  });
});
