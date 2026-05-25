import { describe, it, expect } from 'vitest';
import { calculateSocialSecurity, projectAnnualSS } from './socialSecurityCalc';

describe('calculateSocialSecurity', () => {
  it('tarifa plana primer año (< 12 meses)', () => {
    const r = calculateSocialSecurity({
      monthlyNetIncome: 2000,
      monthsAsFreelance: 6,
    });
    expect(r.isFlatRate).toBe(true);
    expect(r.recommendedMonthlyFee).toBe(80);
    expect(r.yearlyFee).toBe(960);
  });

  it('mes 13 ya NO es tarifa plana', () => {
    const r = calculateSocialSecurity({
      monthlyNetIncome: 1500,
      monthsAsFreelance: 13,
    });
    expect(r.isFlatRate).toBe(false);
    expect(r.recommendedMonthlyFee).toBeGreaterThan(80);
  });

  it('ingreso 1500€/mes → tramo correcto', () => {
    const r = calculateSocialSecurity({
      monthlyNetIncome: 1500,
      monthsAsFreelance: 24,
    });
    expect(r.applicableTramo.netIncomeMin).toBeLessThanOrEqual(1500);
  });

  it('alta facturación >6000€/mes', () => {
    const r = calculateSocialSecurity({
      monthlyNetIncome: 8000,
      monthsAsFreelance: 36,
    });
    expect(r.recommendedMonthlyFee).toBeGreaterThanOrEqual(500);
  });

  it('base voluntaria mayor → cuota mayor', () => {
    const standard = calculateSocialSecurity({
      monthlyNetIncome: 2000,
      monthsAsFreelance: 24,
    });
    const voluntary = calculateSocialSecurity({
      monthlyNetIncome: 2000,
      monthsAsFreelance: 24,
      voluntaryHigherBase: 2000,
    });
    expect(voluntary.recommendedMonthlyFee).toBeGreaterThan(standard.recommendedMonthlyFee);
  });

  it('humanMessage cita tramo y cuota', () => {
    const r = calculateSocialSecurity({
      monthlyNetIncome: 1500,
      monthsAsFreelance: 24,
    });
    expect(r.humanMessage).toContain('1500');
    expect(r.humanMessage).toContain('mes');
  });

  it('tarifa plana mensaje cita 80€', () => {
    const r = calculateSocialSecurity({
      monthlyNetIncome: 1500,
      monthsAsFreelance: 6,
    });
    expect(r.humanMessage).toContain('80€');
    expect(r.humanMessage).toContain('tarifa plana');
  });

  it('yearlyFee = monthlyFee × 12', () => {
    const r = calculateSocialSecurity({
      monthlyNetIncome: 2000,
      monthsAsFreelance: 24,
    });
    expect(r.yearlyFee).toBe(r.recommendedMonthlyFee * 12);
  });
});

describe('projectAnnualSS', () => {
  it('reparte ingreso anual en 12 meses', () => {
    const r = projectAnnualSS(24000, 24); // 2000€/mes
    expect(r.applicableTramo.netIncomeMin).toBeLessThanOrEqual(2000);
  });

  it('primer año aplica tarifa plana', () => {
    const r = projectAnnualSS(24000, 6);
    expect(r.isFlatRate).toBe(true);
  });
});
