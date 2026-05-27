import { describe, it, expect } from 'vitest';
import { forecastCashflow, type CashflowInput } from './cashflowForecaster.js';

const baseInput: CashflowInput = {
  currentBalance: 10000,
  today: '2026-05-25',
  pendingInvoices: [],
  recurringFlows: [],
  fiscalObligations: [],
};

describe('forecastCashflow', () => {
  it('sin movimientos → saldo plano', () => {
    const r = forecastCashflow(baseInput);
    expect(r.balanceAt30).toBe(10000);
    expect(r.balanceAt60).toBe(10000);
    expect(r.balanceAt90).toBe(10000);
    expect(r.riskOfOverdraft).toBe(false);
  });

  it('serie tiene 91 puntos por defecto (90 días horizonte)', () => {
    const r = forecastCashflow(baseInput);
    expect(r.series).toHaveLength(91);
    expect(r.series[0]!.date).toBe('2026-05-25');
  });

  it('factura pendiente suma al balance en su fecha', () => {
    const r = forecastCashflow({
      ...baseInput,
      pendingInvoices: [
        {
          id: 'inv1',
          amount: 5000,
          expectedDate: '2026-06-15',
          direction: 'INFLOW',
        },
      ],
    });
    const point = r.series.find((p) => p.date === '2026-06-15')!;
    expect(point.inflow).toBe(5000);
    expect(point.balance).toBe(15000);
    expect(r.balanceAt30).toBe(15000); // 25-may + 30 = 24-jun ya con cobro
  });

  it('probabilidad aplica haircut', () => {
    const r = forecastCashflow({
      ...baseInput,
      pendingInvoices: [
        {
          id: 'inv1',
          amount: 1000,
          expectedDate: '2026-06-01',
          direction: 'INFLOW',
          probability: 0.7,
        },
      ],
    });
    const point = r.series.find((p) => p.date === '2026-06-01')!;
    expect(point.inflow).toBe(700);
  });

  it('gasto futuro reduce el balance', () => {
    const r = forecastCashflow({
      ...baseInput,
      pendingInvoices: [
        { id: 'g1', amount: 3000, expectedDate: '2026-06-10', direction: 'OUTFLOW' },
      ],
    });
    const point = r.series.find((p) => p.date === '2026-06-10')!;
    expect(point.outflow).toBe(3000);
    expect(point.balance).toBe(7000);
  });

  it('recurrente mensual genera ocurrencias', () => {
    const r = forecastCashflow({
      ...baseInput,
      recurringFlows: [
        {
          id: 'r1',
          amount: 100,
          direction: 'OUTFLOW',
          frequency: 'MONTHLY',
          nextOccurrence: '2026-06-01',
        },
      ],
    });
    // Esperamos ocurrencias 2026-06-01, 2026-07-01, 2026-08-01
    const occurrences = r.series.filter((p) => p.outflow === 100);
    expect(occurrences.length).toBeGreaterThanOrEqual(2);
  });

  it('recurrente weekly genera más ocurrencias', () => {
    const r = forecastCashflow({
      ...baseInput,
      recurringFlows: [
        {
          id: 'r1',
          amount: 10,
          direction: 'OUTFLOW',
          frequency: 'WEEKLY',
          nextOccurrence: '2026-05-25',
        },
      ],
    });
    const occ = r.series.filter((p) => p.outflow > 0);
    // 90 días / 7 ≈ 13 semanas
    expect(occ.length).toBeGreaterThanOrEqual(10);
  });

  it('recurrente con endsAt se detiene', () => {
    const r = forecastCashflow({
      ...baseInput,
      recurringFlows: [
        {
          id: 'r1',
          amount: 100,
          direction: 'OUTFLOW',
          frequency: 'MONTHLY',
          nextOccurrence: '2026-06-01',
          endsAt: '2026-07-01',
        },
      ],
    });
    const occ = r.series.filter((p) => p.outflow === 100);
    expect(occ).toHaveLength(2); // junio + julio
  });

  it('obligación fiscal se suma como outflow', () => {
    const r = forecastCashflow({
      ...baseInput,
      fiscalObligations: [{ id: 'mod303', dueDate: '2026-07-20', estimatedAmount: 1500 }],
    });
    const point = r.series.find((p) => p.date === '2026-07-20')!;
    expect(point.outflow).toBe(1500);
  });

  it('detecta riesgo de descubierto', () => {
    const r = forecastCashflow({
      ...baseInput,
      currentBalance: 100,
      pendingInvoices: [
        { id: 'g1', amount: 500, expectedDate: '2026-06-01', direction: 'OUTFLOW' },
      ],
    });
    expect(r.riskOfOverdraft).toBe(true);
    expect(r.humanMessage).toContain('descubierto');
  });

  it('humanMessage menciona positivo o negativo', () => {
    const positive = forecastCashflow({
      ...baseInput,
      pendingInvoices: [{ id: '1', amount: 5000, expectedDate: '2026-06-01', direction: 'INFLOW' }],
    });
    expect(positive.humanMessage).toMatch(/aumentar/i);

    const negative = forecastCashflow({
      ...baseInput,
      pendingInvoices: [
        { id: '1', amount: 2000, expectedDate: '2026-06-01', direction: 'OUTFLOW' },
      ],
    });
    expect(negative.humanMessage).toMatch(/disminuir/i);
  });

  it('horizonDays configurable', () => {
    const r = forecastCashflow({ ...baseInput, horizonDays: 30 });
    expect(r.series).toHaveLength(31);
  });

  it('minBalance refleja el punto más bajo', () => {
    const r = forecastCashflow({
      ...baseInput,
      currentBalance: 1000,
      pendingInvoices: [
        { id: 'a', amount: 500, expectedDate: '2026-06-01', direction: 'OUTFLOW' },
        { id: 'b', amount: 1000, expectedDate: '2026-06-15', direction: 'OUTFLOW' },
        { id: 'c', amount: 2000, expectedDate: '2026-07-01', direction: 'INFLOW' },
      ],
    });
    // Mínimo después de a + b = 1000 - 500 - 1000 = -500 el 15 jun
    expect(r.minBalance).toBe(-500);
    expect(r.minBalanceDate).toBe('2026-06-15');
  });
});
