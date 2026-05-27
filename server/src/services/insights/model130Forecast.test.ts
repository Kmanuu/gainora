import { describe, it, expect } from 'vitest';
import { forecastModel130, type DailyTotals } from './model130Forecast.js';

function dailySeries(
  from: string,
  days: number,
  grossPerDay: number,
  expPerDay: number,
): DailyTotals[] {
  const arr: DailyTotals[] = [];
  const start = new Date(from + 'T00:00:00Z');
  for (let i = 0; i < days; i++) {
    const d = new Date(start.getTime() + i * 86_400_000);
    arr.push({
      date: d.toISOString().slice(0, 10),
      grossIncome: grossPerDay,
      deductibleExpenses: expPerDay,
    });
  }
  return arr;
}

describe('forecastModel130', () => {
  it('Q1 a mitad de trimestre: proyecta linealmente', () => {
    const daily = dailySeries('2026-01-01', 45, 200, 50); // 45 días Q1
    const r = forecastModel130({
      period: { year: 2026, quarter: 1 },
      daily,
      today: '2026-02-14', // 45º día
      previouslyPaid: 0,
    });
    expect(r.totalDaysInQuarter).toBe(90);
    expect(r.daysElapsed).toBe(45);
    // Real Q1 (45 días) = 45*200 - 45*50 = 6.750
    // Proyectado al cierre Q1 = 6.750 / 45 * 90 = 13.500
    // Cuota 20% = 2.700
    expect(r.projectedNetEndOfQuarter).toBeCloseTo(13500, 0);
    expect(r.projectedDifferentialPayment).toBeCloseTo(2700, 0);
  });

  it('Q3 con histórico previo Q1+Q2 reales', () => {
    // Q1 (90 días) + Q2 (91 días) + Q3 parcial (30 días)
    const daily = [
      ...dailySeries('2026-01-01', 90, 100, 20), // Q1: net 80*90 = 7.200
      ...dailySeries('2026-04-01', 91, 100, 20), // Q2: net 80*91 = 7.280
      ...dailySeries('2026-07-01', 30, 100, 20), // Q3: 30 días reales
    ];
    const r = forecastModel130({
      period: { year: 2026, quarter: 3 },
      daily,
      today: '2026-07-30',
      previouslyPaid: 0,
    });
    expect(r.daysElapsed).toBeGreaterThan(0);
    // yearBeforeQ3 = 7.200 + 7.280 = 14.480
    // Q3 parcial 30 días → proyectado 92 días Q3 = 30*80 * 92/30 = 7.360
    // total = 14.480 + 7.360 = 21.840
    expect(r.projectedNetEndOfQuarter).toBeCloseTo(21840, 0);
    expect(r.projectedDifferentialPayment).toBeCloseTo(21840 * 0.2, 0);
  });

  it('previouslyPaid se descuenta', () => {
    const daily = dailySeries('2026-01-01', 90, 200, 50);
    const r = forecastModel130({
      period: { year: 2026, quarter: 1 },
      daily,
      today: '2026-03-31', // Q1 cerrado
      previouslyPaid: 0,
    });
    // neto = 90 * 150 = 13.500; cuota = 2.700
    expect(r.projectedDifferentialPayment).toBeCloseTo(2700, 0);

    const r2 = forecastModel130({
      period: { year: 2026, quarter: 2 },
      daily: [...daily, ...dailySeries('2026-04-01', 91, 200, 50)],
      today: '2026-06-30',
      previouslyPaid: 2700,
    });
    // neto YTD = 13.500 + 91*150 = 27.150; cuota total = 5.430; menos 2.700 = 2.730
    expect(r2.projectedDifferentialPayment).toBeCloseTo(2730, 0);
  });

  it('cuota nunca negativa (130 no devuelve)', () => {
    const daily = dailySeries('2026-01-01', 30, 10, 100); // gastos > ingresos
    const r = forecastModel130({
      period: { year: 2026, quarter: 1 },
      daily,
      today: '2026-01-30',
      previouslyPaid: 5000,
    });
    expect(r.projectedDifferentialPayment).toBe(0);
  });

  it('con histórico provee intervalo de confianza', () => {
    const daily = dailySeries('2026-01-01', 45, 200, 50);
    const r = forecastModel130({
      period: { year: 2026, quarter: 1 },
      daily,
      today: '2026-02-14',
      previouslyPaid: 0,
      historicalQuarterTotals: [2500, 2800, 2400, 2700],
    });
    expect(r.hasHistoricalSignal).toBe(true);
    expect(r.confidenceInterval.low).toBeLessThanOrEqual(r.projectedDifferentialPayment);
    expect(r.confidenceInterval.high).toBeGreaterThanOrEqual(r.projectedDifferentialPayment);
  });

  it('sin histórico — low=high=cuota', () => {
    const daily = dailySeries('2026-01-01', 45, 200, 50);
    const r = forecastModel130({
      period: { year: 2026, quarter: 1 },
      daily,
      today: '2026-02-14',
      previouslyPaid: 0,
    });
    expect(r.hasHistoricalSignal).toBe(false);
    expect(r.confidenceInterval.low).toBe(r.projectedDifferentialPayment);
  });

  it('humanMessage menciona Q y porcentaje', () => {
    const daily = dailySeries('2026-01-01', 30, 100, 20);
    const r = forecastModel130({
      period: { year: 2026, quarter: 1 },
      daily,
      today: '2026-01-30',
      previouslyPaid: 0,
    });
    expect(r.humanMessage).toContain('Q1');
    expect(r.humanMessage).toMatch(/\d+%/);
  });

  it('trimestre ya cerrado no extrapola', () => {
    const daily = dailySeries('2026-01-01', 90, 100, 20);
    const r = forecastModel130({
      period: { year: 2026, quarter: 1 },
      daily,
      today: '2026-04-15', // Q1 cerrado
      previouslyPaid: 0,
    });
    // 90 * 80 = 7.200
    expect(r.projectedNetEndOfQuarter).toBeCloseTo(7200, 0);
  });

  it('rate configurable (regimen agrario 2%)', () => {
    const daily = dailySeries('2026-01-01', 90, 200, 50);
    const r = forecastModel130({
      period: { year: 2026, quarter: 1 },
      daily,
      today: '2026-03-31',
      previouslyPaid: 0,
      taxRate: 0.02,
    });
    expect(r.projectedDifferentialPayment).toBeCloseTo(13500 * 0.02, 0);
  });
});
