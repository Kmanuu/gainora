import { describe, it, expect } from 'vitest';
import { computeAEATPenalty } from './penaltyCalculatorAEAT';

describe('computeAEATPenalty (client copy)', () => {
  it('45 días = 2 meses = 2%', () => {
    const r = computeAEATPenalty({
      amountDue: 1000,
      deadlineDate: '2026-04-20',
      filedDate: '2026-06-04',
    });
    expect(r.monthsLate).toBe(2);
    expect(r.surchargePercent).toBe(2);
  });

  it('pago inmediato → descuento 25%', () => {
    const r = computeAEATPenalty({
      amountDue: 1000,
      deadlineDate: '2026-04-20',
      filedDate: '2026-04-25',
      paidImmediatelyAndCompliant: true,
    });
    expect(r.surchargePercent).toBe(0.75);
  });
});
