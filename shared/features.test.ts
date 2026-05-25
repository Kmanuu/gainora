import { describe, it, expect } from 'vitest';
import {
  planHasFeature,
  planLimitFor,
  checkLimit,
  listFeaturesForPlan,
  isPlanAtLeast,
  minPlanFor,
  PLAN_ORDER,
} from './features';

describe('PLAN_ORDER', () => {
  it('FREE < ESSENTIAL < PRO < MAX', () => {
    expect(PLAN_ORDER.FREE).toBeLessThan(PLAN_ORDER.ESSENTIAL);
    expect(PLAN_ORDER.ESSENTIAL).toBeLessThan(PLAN_ORDER.PRO);
    expect(PLAN_ORDER.PRO).toBeLessThan(PLAN_ORDER.MAX);
  });
});

describe('planHasFeature — coincide con project_pricing.md', () => {
  it('tax-summary disponible en TODOS los planes', () => {
    expect(planHasFeature('FREE', 'tax-summary')).toBe(true);
    expect(planHasFeature('ESSENTIAL', 'tax-summary')).toBe(true);
    expect(planHasFeature('PRO', 'tax-summary')).toBe(true);
    expect(planHasFeature('MAX', 'tax-summary')).toBe(true);
  });

  it('verifactu-real solo en PRO+', () => {
    expect(planHasFeature('FREE', 'verifactu-real')).toBe(false);
    expect(planHasFeature('ESSENTIAL', 'verifactu-real')).toBe(false);
    expect(planHasFeature('PRO', 'verifactu-real')).toBe(true);
    expect(planHasFeature('MAX', 'verifactu-real')).toBe(true);
  });

  it('asesor-mode solo en MAX', () => {
    expect(planHasFeature('FREE', 'asesor-mode')).toBe(false);
    expect(planHasFeature('ESSENTIAL', 'asesor-mode')).toBe(false);
    expect(planHasFeature('PRO', 'asesor-mode')).toBe(false);
    expect(planHasFeature('MAX', 'asesor-mode')).toBe(true);
  });

  it('ai-assistant disponible en ESSENTIAL+', () => {
    expect(planHasFeature('FREE', 'ai-assistant')).toBe(false);
    expect(planHasFeature('ESSENTIAL', 'ai-assistant')).toBe(true);
  });

  it('import-excel desde ESSENTIAL', () => {
    expect(planHasFeature('FREE', 'import-excel')).toBe(false);
    expect(planHasFeature('ESSENTIAL', 'import-excel')).toBe(true);
  });
});

describe('planLimitFor — coincide con project_pricing.md', () => {
  it('invoices-per-month: 5 FREE, Infinity resto', () => {
    expect(planLimitFor('FREE', 'invoices-per-month')).toBe(5);
    expect(planLimitFor('ESSENTIAL', 'invoices-per-month')).toBe(Infinity);
    expect(planLimitFor('PRO', 'invoices-per-month')).toBe(Infinity);
    expect(planLimitFor('MAX', 'invoices-per-month')).toBe(Infinity);
  });

  it('clients: 3 FREE, Infinity resto', () => {
    expect(planLimitFor('FREE', 'clients')).toBe(3);
    expect(planLimitFor('ESSENTIAL', 'clients')).toBe(Infinity);
  });

  it('ai-questions-per-month: 0/10/Inf/Inf', () => {
    expect(planLimitFor('FREE', 'ai-questions-per-month')).toBe(0);
    expect(planLimitFor('ESSENTIAL', 'ai-questions-per-month')).toBe(10);
    expect(planLimitFor('PRO', 'ai-questions-per-month')).toBe(Infinity);
    expect(planLimitFor('MAX', 'ai-questions-per-month')).toBe(Infinity);
  });

  it('asesor-clients: solo MAX hasta 50', () => {
    expect(planLimitFor('FREE', 'asesor-clients')).toBe(0);
    expect(planLimitFor('PRO', 'asesor-clients')).toBe(0);
    expect(planLimitFor('MAX', 'asesor-clients')).toBe(50);
  });
});

describe('checkLimit', () => {
  it('FREE con 4 facturas: allowed=true (4 < 5)', () => {
    const r = checkLimit('FREE', 'invoices-per-month', 4);
    expect(r.allowed).toBe(true);
    expect(r.remaining).toBe(1);
  });

  it('FREE con 5 facturas: allowed=false (5 < 5 = false)', () => {
    const r = checkLimit('FREE', 'invoices-per-month', 5);
    expect(r.allowed).toBe(false);
    expect(r.remaining).toBe(0);
  });

  it('FREE con 6 facturas: allowed=false, remaining negativo', () => {
    const r = checkLimit('FREE', 'invoices-per-month', 6);
    expect(r.allowed).toBe(false);
    expect(r.remaining).toBe(-1);
  });

  it('Infinity: siempre allowed, remaining Infinity', () => {
    const r = checkLimit('PRO', 'invoices-per-month', 999999);
    expect(r.allowed).toBe(true);
    expect(r.remaining).toBe(Infinity);
  });
});

describe('listFeaturesForPlan', () => {
  it('FREE tiene tax-summary pero no asesor-mode', () => {
    const f = listFeaturesForPlan('FREE');
    expect(f['tax-summary']).toBe(true);
    expect(f['asesor-mode']).toBe(false);
    expect(f['verifactu-real']).toBe(false);
  });

  it('MAX tiene todas las booleanas en true', () => {
    const f = listFeaturesForPlan('MAX');
    for (const value of Object.values(f)) {
      expect(value).toBe(true);
    }
  });
});

describe('isPlanAtLeast', () => {
  it('PRO >= ESSENTIAL', () => {
    expect(isPlanAtLeast('PRO', 'ESSENTIAL')).toBe(true);
  });

  it('FREE NO >= ESSENTIAL', () => {
    expect(isPlanAtLeast('FREE', 'ESSENTIAL')).toBe(false);
  });

  it('mismo plan: true', () => {
    expect(isPlanAtLeast('PRO', 'PRO')).toBe(true);
  });
});

describe('minPlanFor', () => {
  it('tax-summary requiere FREE', () => {
    expect(minPlanFor('tax-summary')).toBe('FREE');
  });

  it('verifactu-real requiere PRO', () => {
    expect(minPlanFor('verifactu-real')).toBe('PRO');
  });

  it('asesor-mode requiere MAX', () => {
    expect(minPlanFor('asesor-mode')).toBe('MAX');
  });

  it('import-excel requiere ESSENTIAL', () => {
    expect(minPlanFor('import-excel')).toBe('ESSENTIAL');
  });
});
