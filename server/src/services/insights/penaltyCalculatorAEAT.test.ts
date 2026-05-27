import { describe, it, expect } from 'vitest';
import { computeAEATPenalty } from './penaltyCalculatorAEAT.js';

describe('computeAEATPenalty', () => {
  it('dentro de plazo → sin recargo', () => {
    const r = computeAEATPenalty({
      amountDue: 1000,
      deadlineDate: '2026-04-20',
      filedDate: '2026-04-15',
    });
    expect(r.daysLate).toBe(0);
    expect(r.surcharge).toBe(0);
    expect(r.humanMessage).toContain('dentro de plazo');
  });

  it('1 día tarde → 1% (1 mes para AEAT)', () => {
    const r = computeAEATPenalty({
      amountDue: 1000,
      deadlineDate: '2026-04-20',
      filedDate: '2026-04-21',
    });
    expect(r.daysLate).toBe(1);
    expect(r.monthsLate).toBe(1);
    expect(r.surchargePercent).toBe(1);
    expect(r.surcharge).toBe(10);
  });

  it('45 días tarde → 2 meses → 2%', () => {
    const r = computeAEATPenalty({
      amountDue: 1000,
      deadlineDate: '2026-04-20',
      filedDate: '2026-06-04', // 45 días
    });
    expect(r.monthsLate).toBe(2);
    expect(r.surchargePercent).toBe(2);
    expect(r.surcharge).toBe(20);
  });

  it('11 meses tarde → 11%', () => {
    const r = computeAEATPenalty({
      amountDue: 1000,
      deadlineDate: '2026-01-20',
      filedDate: '2026-12-15', // ~330 días
    });
    expect(r.monthsLate).toBeGreaterThanOrEqual(11);
    expect(r.surchargePercent).toBeLessThanOrEqual(12);
  });

  it('más de 12 meses → 15% + intereses', () => {
    const r = computeAEATPenalty({
      amountDue: 10000,
      deadlineDate: '2024-01-20',
      filedDate: '2026-05-25', // ~860 días
    });
    expect(r.surchargePercent).toBe(15);
    expect(r.surcharge).toBe(1500);
    expect(r.interest).toBeGreaterThan(0);
    expect(r.totalExtra).toBeGreaterThan(1500);
  });

  it('descuento 25% si pago inmediato', () => {
    const sin = computeAEATPenalty({
      amountDue: 1000,
      deadlineDate: '2026-04-20',
      filedDate: '2026-04-25',
    });
    const con = computeAEATPenalty({
      amountDue: 1000,
      deadlineDate: '2026-04-20',
      filedDate: '2026-04-25',
      paidImmediatelyAndCompliant: true,
    });
    expect(con.surchargePercent).toBe(sin.surchargePercent * 0.75);
    expect(con.surcharge).toBe(sin.surcharge * 0.75);
  });

  it('requerimiento previo → multa 50%-150% (no recargo)', () => {
    const r = computeAEATPenalty({
      amountDue: 1000,
      deadlineDate: '2026-04-20',
      filedDate: '2026-05-25',
      hadPreviousRequirement: true,
    });
    expect(r.surcharge).toBe(0);
    expect(r.coerciveFineRange).toBeDefined();
    expect(r.coerciveFineRange!.min).toBe(500);
    expect(r.coerciveFineRange!.max).toBe(1500);
    expect(r.humanMessage).toContain('requerimiento previo');
  });

  it('interestRate configurable', () => {
    const r = computeAEATPenalty({
      amountDue: 10000,
      deadlineDate: '2024-01-20',
      filedDate: '2026-05-25',
      interestRate: 0.05,
    });
    // 5% > 4.0625% → más intereses
    const r2 = computeAEATPenalty({
      amountDue: 10000,
      deadlineDate: '2024-01-20',
      filedDate: '2026-05-25',
    });
    expect(r.interest).toBeGreaterThan(r2.interest);
  });

  it('humanMessage tiene importe a pagar', () => {
    const r = computeAEATPenalty({
      amountDue: 1000,
      deadlineDate: '2026-04-20',
      filedDate: '2026-04-25',
    });
    expect(r.humanMessage).toContain('10.00 €');
  });

  it('amountDue 0 → recargo 0 € pero sigue calculando %', () => {
    const r = computeAEATPenalty({
      amountDue: 0,
      deadlineDate: '2026-04-20',
      filedDate: '2026-05-25',
    });
    expect(r.surcharge).toBe(0);
    expect(r.surchargePercent).toBeGreaterThan(0);
  });
});
