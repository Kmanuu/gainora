// ============================================================================
// PricingPage.test.ts — Funciones puras del pricing
// ============================================================================
// Verifica el formateo de precios y los cálculos de ahorro que aparecen
// en cada tarjeta de plan. Si esto se rompe, los clientes ven números mal
// — directamente perjudicial para conversión y para confianza en la marca.
// ============================================================================

import { describe, it, expect } from 'vitest';
import { formatPrice, annualTotalSavings, launchSavings, PLANS, type Plan } from './PricingPage';

describe('formatPrice', () => {
  it('formatea 0 como "0€" sin decimales para Free', () => {
    expect(formatPrice(0)).toBe('0€');
  });

  it('formatea precios con coma decimal española', () => {
    expect(formatPrice(9.9)).toBe('9,90€');
    expect(formatPrice(19.9)).toBe('19,90€');
    expect(formatPrice(49.9)).toBe('49,90€');
    expect(formatPrice(99.9)).toBe('99,90€');
  });

  it('preserva dos decimales', () => {
    expect(formatPrice(7.9)).toBe('7,90€');
    expect(formatPrice(15.9)).toBe('15,90€');
  });
});

describe('annualTotalSavings', () => {
  it('devuelve 0 para el plan Free', () => {
    const free = PLANS.find((p) => p.slug === 'free')!;
    expect(annualTotalSavings(free)).toBe(0);
  });

  it('Essential: 9,90 → 7,90 anual ⇒ 24€/año ahorrados', () => {
    const essential = PLANS.find((p) => p.slug === 'essential')!;
    expect(annualTotalSavings(essential)).toBe(24);
  });

  it('Pro: 19,90 → 15,90 anual ⇒ 48€/año ahorrados', () => {
    const pro = PLANS.find((p) => p.slug === 'pro')!;
    expect(annualTotalSavings(pro)).toBe(48);
  });

  it('Max: 49,90 → 39,90 anual ⇒ 120€/año ahorrados', () => {
    const max = PLANS.find((p) => p.slug === 'max')!;
    expect(annualTotalSavings(max)).toBe(120);
  });
});

describe('launchSavings', () => {
  it('devuelve 0 para el plan Free', () => {
    const free = PLANS.find((p) => p.slug === 'free')!;
    expect(launchSavings(free)).toBe(0);
  });

  it('Essential: (19,90 − 9,90) × 3 = 30€ en 3 meses', () => {
    const essential = PLANS.find((p) => p.slug === 'essential')!;
    expect(launchSavings(essential)).toBe(30);
  });

  it('Pro: (39,90 − 19,90) × 3 = 60€ en 3 meses', () => {
    const pro = PLANS.find((p) => p.slug === 'pro')!;
    expect(launchSavings(pro)).toBe(60);
  });

  it('Max: (99,90 − 49,90) × 3 = 150€ en 3 meses', () => {
    const max = PLANS.find((p) => p.slug === 'max')!;
    expect(launchSavings(max)).toBe(150);
  });
});

describe('PLANS — invariantes acordados con CEO (memory/project_pricing.md)', () => {
  it('hay exactamente 4 planes en este orden: Free, Essential, Pro, Max', () => {
    expect(PLANS.map((p) => p.slug)).toEqual(['free', 'essential', 'pro', 'max']);
  });

  it('los precios promocionales coinciden con la decisión del CEO', () => {
    expect(PLANS.find((p) => p.slug === 'free')!.monthly).toBe(0);
    expect(PLANS.find((p) => p.slug === 'essential')!.monthly).toBe(9.9);
    expect(PLANS.find((p) => p.slug === 'pro')!.monthly).toBe(19.9);
    expect(PLANS.find((p) => p.slug === 'max')!.monthly).toBe(49.9);
  });

  it('los tachados psicológicos son el doble del promocional', () => {
    expect(PLANS.find((p) => p.slug === 'essential')!.monthlyStriked).toBe(19.9);
    expect(PLANS.find((p) => p.slug === 'pro')!.monthlyStriked).toBe(39.9);
    expect(PLANS.find((p) => p.slug === 'max')!.monthlyStriked).toBe(99.9);
  });

  it('solo Pro está destacado con badge "MÁS POPULAR"', () => {
    const highlighted: Plan[] = PLANS.filter((p) => p.highlighted);
    expect(highlighted).toHaveLength(1);
    expect(highlighted[0]?.slug).toBe('pro');
    expect(highlighted[0]?.badge).toBe('MÁS POPULAR');
  });

  it('el descuento anual respecto al mensual ronda el 20%', () => {
    const paying = PLANS.filter((p) => p.monthly > 0);
    for (const plan of paying) {
      const pct = (plan.monthly - plan.annualMonthly) / plan.monthly;
      expect(pct).toBeGreaterThanOrEqual(0.18);
      expect(pct).toBeLessThanOrEqual(0.22);
    }
  });
});
