import { describe, it, expect } from 'vitest';
import { previewPlanChange, type PlanChangeInput } from './planChangePreview';

const BASE: PlanChangeInput = {
  currentPlan: 'ESSENTIAL',
  currentBillingPeriod: 'monthly',
  currentPeriodStart: new Date('2026-05-01'),
  currentPeriodEnd: new Date('2026-06-01'),
  desiredPlan: 'PRO',
  desiredBillingPeriod: 'monthly',
  changeDate: new Date('2026-05-15'),
};

describe('previewPlanChange', () => {
  it('upgrade ESSENTIAL → PRO a mitad de mes', () => {
    const r = previewPlanChange(BASE);
    expect(r.isUpgrade).toBe(true);
    expect(r.isDowngrade).toBe(false);
    // 17 días restantes / 31 días totales
    // PRO prorrateado ≈ 19.9 * 17/31 = 10.92
    // ESSENTIAL no usado ≈ 9.9 * 17/31 = 5.43
    // chargedToday ≈ 10.92 - 5.43 = 5.49
    expect(r.chargedTodayEur).toBeCloseTo(5.49, 1);
    expect(r.nextChargeEur).toBe(19.9);
    expect(r.nextChargeDate).toBe('2026-06-01');
  });

  it('humanSteps cubre los 3 pasos clave', () => {
    const r = previewPlanChange(BASE);
    expect(r.humanSteps).toHaveLength(3);
    expect(r.humanSteps[0]).toContain('ESSENTIAL');
    expect(r.humanSteps[0]).toContain('PRO');
    expect(r.humanSteps[2]).toContain('2026-06-01');
  });

  it('downgrade PRO → ESSENTIAL no cobra hoy', () => {
    const r = previewPlanChange({
      ...BASE,
      currentPlan: 'PRO',
      desiredPlan: 'ESSENTIAL',
    });
    expect(r.isDowngrade).toBe(true);
    expect(r.chargedTodayEur).toBe(0);
    expect(r.nextChargeEur).toBe(9.9);
  });

  it('downgrade humanSteps explica que mantiene plan actual', () => {
    const r = previewPlanChange({
      ...BASE,
      currentPlan: 'PRO',
      desiredPlan: 'ESSENTIAL',
    });
    expect(r.humanSteps.join(' ')).toContain('Mantienes el PRO');
  });

  it('FREE → PRO upgrade desde free no descuenta', () => {
    const r = previewPlanChange({
      ...BASE,
      currentPlan: 'FREE',
      desiredPlan: 'PRO',
    });
    expect(r.isUpgrade).toBe(true);
    // FREE = 0, así que chargedToday = prorrateo PRO
    expect(r.chargedTodayEur).toBeCloseTo(10.92, 1);
  });

  it('cambio a anual cobra el anual menos lo no usado', () => {
    const r = previewPlanChange({
      ...BASE,
      desiredPlan: 'ESSENTIAL',
      desiredBillingPeriod: 'yearly',
    });
    expect(r.isUpgrade).toBe(false);
    expect(r.isDowngrade).toBe(false);
    // ESSENTIAL anual = 95.04 (9.9*12*0.8)
    // No usado mensual ≈ 5.43
    // chargedToday ≈ 95.04 - 5.43 = 89.61
    expect(r.chargedTodayEur).toBeGreaterThan(80);
    expect(r.chargedTodayEur).toBeLessThan(95);
  });

  it('cambio a mensual no cobra hoy', () => {
    const r = previewPlanChange({
      ...BASE,
      currentBillingPeriod: 'yearly',
      desiredPlan: 'ESSENTIAL',
      desiredBillingPeriod: 'monthly',
    });
    expect(r.chargedTodayEur).toBe(0);
  });

  it('emailSummary cita importes y fecha exacta', () => {
    const r = previewPlanChange(BASE);
    expect(r.emailSummary).toContain('ESSENTIAL');
    expect(r.emailSummary).toContain('PRO');
    expect(r.emailSummary).toContain('2026-06-01');
  });

  it('chargedTodayEur nunca es negativo (saneamiento)', () => {
    const r = previewPlanChange({
      ...BASE,
      currentPlan: 'MAX',
      desiredPlan: 'FREE',
    });
    expect(r.chargedTodayEur).toBeGreaterThanOrEqual(0);
  });

  it('downgrade a FREE: próximo cargo 0', () => {
    const r = previewPlanChange({
      ...BASE,
      currentPlan: 'PRO',
      desiredPlan: 'FREE',
    });
    expect(r.nextChargeEur).toBe(0);
  });

  it('upgrade día 1 del mes cobra prorrateo casi completo', () => {
    const r = previewPlanChange({
      ...BASE,
      changeDate: new Date('2026-05-01'),
    });
    // Casi mes entero, PRO 19.9 - ESSENTIAL 9.9 ≈ 10
    expect(r.chargedTodayEur).toBeGreaterThan(8);
    expect(r.chargedTodayEur).toBeLessThan(11);
  });
});
