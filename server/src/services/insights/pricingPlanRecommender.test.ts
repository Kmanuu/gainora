import { describe, it, expect } from 'vitest';
import { recommendPlan, type UsageMetrics, PLANS } from './pricingPlanRecommender.js';

const usage = (overrides: Partial<UsageMetrics> = {}): UsageMetrics => ({
  invoicesThisMonth: 0,
  activeClients: 0,
  hasBankImports: false,
  usesAiInsights: false,
  hasRecurringContracts: false,
  filesAeatModels: false,
  isAdvisorMode: false,
  exportsForExternalAdvisor: false,
  ...overrides,
});

describe('recommendPlan', () => {
  it('usuario sin nada → FREE STAY', () => {
    const r = recommendPlan(usage(), 'free');
    expect(r.recommendedPlan).toBe('free');
    expect(r.action).toBe('STAY');
  });

  it('6 facturas/mes en FREE → UPGRADE essential', () => {
    const r = recommendPlan(usage({ invoicesThisMonth: 6 }), 'free');
    expect(r.recommendedPlan).toBe('essential');
    expect(r.action).toBe('UPGRADE');
    expect(r.reasons.join(' ')).toContain('6 facturas');
  });

  it('11 clientes → essential', () => {
    const r = recommendPlan(usage({ activeClients: 11 }), 'free');
    expect(r.recommendedPlan).toBe('essential');
  });

  it('100 facturas/mes → pro', () => {
    const r = recommendPlan(usage({ invoicesThisMonth: 100 }), 'essential');
    expect(r.recommendedPlan).toBe('pro');
  });

  it('IA insights → mínimo pro', () => {
    const r = recommendPlan(usage({ usesAiInsights: true }), 'essential');
    expect(r.recommendedPlan).toBe('pro');
    expect(r.action).toBe('UPGRADE');
  });

  it('banking → mínimo pro', () => {
    const r = recommendPlan(usage({ hasBankImports: true }), 'essential');
    expect(r.recommendedPlan).toBe('pro');
  });

  it('modo asesor → max', () => {
    const r = recommendPlan(usage({ isAdvisorMode: true, managedSubAccounts: 10 }), 'pro');
    expect(r.recommendedPlan).toBe('max');
    expect(r.action).toBe('UPGRADE');
  });

  it('uso ligero en plan caro → DOWNGRADE', () => {
    const r = recommendPlan(usage({ invoicesThisMonth: 3, activeClients: 2 }), 'pro');
    expect(r.action).toBe('DOWNGRADE');
    expect(r.recommendedPlan).toBe('free');
  });

  it('monthlyDelta positivo si UPGRADE', () => {
    const r = recommendPlan(usage({ invoicesThisMonth: 100 }), 'free');
    expect(r.monthlyDelta).toBeGreaterThan(0);
  });

  it('monthlyDelta negativo si DOWNGRADE', () => {
    const r = recommendPlan(usage(), 'max');
    expect(r.monthlyDelta).toBeLessThan(0);
  });

  it('annualSavings = 20% off del recomendado × 12', () => {
    const r = recommendPlan(usage({ invoicesThisMonth: 30 }), 'essential');
    // Essential 9.9 → 20% off = 1.98, × 12 = 23.76
    expect(r.annualSavings).toBeCloseTo(23.76, 1);
  });

  it('reasons no vacías cuando UPGRADE', () => {
    const r = recommendPlan(usage({ invoicesThisMonth: 6 }), 'free');
    expect(r.reasons.length).toBeGreaterThan(0);
  });

  it('STAY reasons indican plan cubre', () => {
    const r = recommendPlan(usage(), 'free');
    expect(r.reasons[0]).toContain('cubre');
  });

  it('AEAT presentación requiere essential mínimo', () => {
    const r = recommendPlan(usage({ filesAeatModels: true }), 'free');
    expect(['essential', 'pro', 'max']).toContain(r.recommendedPlan);
    expect(r.action).toBe('UPGRADE');
  });

  it('PLANS export con precios correctos 2026-05', () => {
    expect(PLANS.free.priceMonthly).toBe(0);
    expect(PLANS.essential.priceMonthly).toBe(9.9);
    expect(PLANS.pro.priceMonthly).toBe(19.9);
    expect(PLANS.max.priceMonthly).toBe(49.9);
  });
});
