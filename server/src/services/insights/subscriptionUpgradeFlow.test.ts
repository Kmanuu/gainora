import { describe, it, expect } from 'vitest';
import { calculateUpgradeFlow } from './subscriptionUpgradeFlow.js';

describe('calculateUpgradeFlow', () => {
  it('UPGRADE de 9.90 a 19.90 a mitad de mes', () => {
    const r = calculateUpgradeFlow({
      currentPlanMonthlyPrice: 9.9,
      newPlanMonthlyPrice: 19.9,
      currentCycleStart: '2026-05-01',
      currentCycleEnd: '2026-05-31',
      changeDate: '2026-05-15',
    });
    expect(r.changeType).toBe('UPGRADE');
    // 30 días ciclo, 14 usados, 16 restantes
    expect(r.cycleDays).toBe(30);
    expect(r.daysUsed).toBe(14);
    expect(r.daysRemaining).toBe(16);
    // consumido = 9.9 * 14/30 = 4.62
    expect(r.consumedAtCurrentRate).toBeCloseTo(4.62, 1);
    // crédito = 9.9 - 4.62 = 5.28
    expect(r.creditAccumulated).toBeCloseTo(5.28, 1);
    // prorrate nuevo = 19.9 * 16/30 ≈ 10.61
    expect(r.newPlanProrate).toBeCloseTo(10.61, 1);
    // immediate = 10.61 - 5.28 ≈ 5.33
    expect(r.immediateCharge).toBeCloseTo(5.33, 1);
  });

  it('DOWNGRADE genera crédito (immediateCharge negativo)', () => {
    const r = calculateUpgradeFlow({
      currentPlanMonthlyPrice: 49.9,
      newPlanMonthlyPrice: 19.9,
      currentCycleStart: '2026-05-01',
      currentCycleEnd: '2026-05-31',
      changeDate: '2026-05-15',
    });
    expect(r.changeType).toBe('DOWNGRADE');
    expect(r.immediateCharge).toBeLessThan(0);
    expect(r.humanMessage).toContain('crédito');
  });

  it('SAME precio → cargo 0', () => {
    const r = calculateUpgradeFlow({
      currentPlanMonthlyPrice: 19.9,
      newPlanMonthlyPrice: 19.9,
      currentCycleStart: '2026-05-01',
      currentCycleEnd: '2026-05-31',
      changeDate: '2026-05-15',
    });
    expect(r.changeType).toBe('SAME');
  });

  it('cambio el día 1 → consume 0', () => {
    const r = calculateUpgradeFlow({
      currentPlanMonthlyPrice: 9.9,
      newPlanMonthlyPrice: 19.9,
      currentCycleStart: '2026-05-01',
      currentCycleEnd: '2026-05-31',
      changeDate: '2026-05-01',
    });
    expect(r.daysUsed).toBe(0);
    // Crédito = 9.9 completo. Prorrate nuevo = 19.9. Immediate = 10
    expect(r.creditAccumulated).toBeCloseTo(9.9, 1);
    expect(r.immediateCharge).toBeCloseTo(10, 1);
  });

  it('cambio en último día → consume todo', () => {
    const r = calculateUpgradeFlow({
      currentPlanMonthlyPrice: 9.9,
      newPlanMonthlyPrice: 19.9,
      currentCycleStart: '2026-05-01',
      currentCycleEnd: '2026-05-31',
      changeDate: '2026-05-31',
    });
    expect(r.daysRemaining).toBe(0);
    expect(r.creditAccumulated).toBeCloseTo(0, 1);
    expect(r.immediateCharge).toBeCloseTo(0, 1);
  });

  it('nextFullChargeAmount = nuevo plan completo', () => {
    const r = calculateUpgradeFlow({
      currentPlanMonthlyPrice: 9.9,
      newPlanMonthlyPrice: 19.9,
      currentCycleStart: '2026-05-01',
      currentCycleEnd: '2026-05-31',
      changeDate: '2026-05-15',
    });
    expect(r.nextFullChargeAmount).toBe(19.9);
  });

  it('humanMessage UPGRADE menciona cargo', () => {
    const r = calculateUpgradeFlow({
      currentPlanMonthlyPrice: 9.9,
      newPlanMonthlyPrice: 49.9,
      currentCycleStart: '2026-05-01',
      currentCycleEnd: '2026-05-31',
      changeDate: '2026-05-15',
    });
    expect(r.humanMessage).toContain('Cargo');
  });
});
