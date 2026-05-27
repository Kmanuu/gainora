import { describe, expect, it } from 'vitest';
import {
  PLAN_CONFIG,
  PLAN_ORDER,
  comparePlans,
  isUpgrade,
  planForStripePriceId,
  resolveStripePriceId,
} from './planConfig';

describe('planConfig — Stripe pricing', () => {
  describe('PLAN_CONFIG', () => {
    it('tiene los 4 planes acordados con el CEO', () => {
      expect(Object.keys(PLAN_CONFIG).sort()).toEqual(['ESSENTIAL', 'FREE', 'MAX', 'PRO']);
    });

    it('precios mensuales coinciden con el acuerdo 2026-05-21', () => {
      expect(PLAN_CONFIG.FREE.priceCentsMonthly).toBe(0);
      expect(PLAN_CONFIG.ESSENTIAL.priceCentsMonthly).toBe(990);
      expect(PLAN_CONFIG.PRO.priceCentsMonthly).toBe(1990);
      expect(PLAN_CONFIG.MAX.priceCentsMonthly).toBe(4990);
    });

    it('precios anuales aplican el descuento aprox -20%', () => {
      expect(PLAN_CONFIG.ESSENTIAL.priceCentsYearly).toBe(790);
      expect(PLAN_CONFIG.PRO.priceCentsYearly).toBe(1590);
      expect(PLAN_CONFIG.MAX.priceCentsYearly).toBe(3990);
    });

    it('tachados son el doble (jugada psicológica)', () => {
      expect(PLAN_CONFIG.ESSENTIAL.anchorCentsMonthly).toBe(1990);
      expect(PLAN_CONFIG.PRO.anchorCentsMonthly).toBe(3990);
      expect(PLAN_CONFIG.MAX.anchorCentsMonthly).toBe(9990);
    });

    it('FREE no usa Stripe (sin price ids)', () => {
      expect(PLAN_CONFIG.FREE.stripePriceIdEnvMonthly).toBeNull();
      expect(PLAN_CONFIG.FREE.stripePriceIdEnvYearly).toBeNull();
    });

    it('todos los planes de pago referencian env vars de Stripe', () => {
      for (const plan of ['ESSENTIAL', 'PRO', 'MAX'] as const) {
        expect(PLAN_CONFIG[plan].stripePriceIdEnvMonthly).toMatch(/^STRIPE_PRICE_/);
        expect(PLAN_CONFIG[plan].stripePriceIdEnvYearly).toMatch(/^STRIPE_PRICE_/);
      }
    });
  });

  describe('comparePlans / isUpgrade', () => {
    it('PLAN_ORDER va de FREE→MAX', () => {
      expect(PLAN_ORDER).toEqual(['FREE', 'ESSENTIAL', 'PRO', 'MAX']);
    });

    it('comparePlans devuelve diferencia ordinal', () => {
      expect(comparePlans('FREE', 'PRO')).toBeLessThan(0);
      expect(comparePlans('MAX', 'ESSENTIAL')).toBeGreaterThan(0);
      expect(comparePlans('PRO', 'PRO')).toBe(0);
    });

    it('isUpgrade detecta subidas', () => {
      expect(isUpgrade('FREE', 'PRO')).toBe(true);
      expect(isUpgrade('PRO', 'MAX')).toBe(true);
      expect(isUpgrade('PRO', 'FREE')).toBe(false);
      expect(isUpgrade('MAX', 'MAX')).toBe(false);
    });
  });

  describe('resolveStripePriceId', () => {
    it('FREE devuelve null en cualquier intervalo', () => {
      expect(resolveStripePriceId('FREE', 'MONTHLY', {})).toBeNull();
      expect(resolveStripePriceId('FREE', 'YEARLY', {})).toBeNull();
    });

    it('lee el priceId del env var configurado', () => {
      const env = {
        STRIPE_PRICE_PRO_MONTHLY: 'price_abc123',
        STRIPE_PRICE_PRO_YEARLY: 'price_def456',
      } as NodeJS.ProcessEnv;
      expect(resolveStripePriceId('PRO', 'MONTHLY', env)).toBe('price_abc123');
      expect(resolveStripePriceId('PRO', 'YEARLY', env)).toBe('price_def456');
    });

    it('devuelve null si la env var no existe', () => {
      expect(resolveStripePriceId('PRO', 'MONTHLY', {})).toBeNull();
    });
  });

  describe('planForStripePriceId (lookup inverso para webhooks)', () => {
    const env = {
      STRIPE_PRICE_ESSENTIAL_MONTHLY: 'price_ess_m',
      STRIPE_PRICE_ESSENTIAL_YEARLY: 'price_ess_y',
      STRIPE_PRICE_PRO_MONTHLY: 'price_pro_m',
      STRIPE_PRICE_PRO_YEARLY: 'price_pro_y',
      STRIPE_PRICE_MAX_MONTHLY: 'price_max_m',
      STRIPE_PRICE_MAX_YEARLY: 'price_max_y',
    } as NodeJS.ProcessEnv;

    it('identifica plan + intervalo a partir de priceId', () => {
      expect(planForStripePriceId('price_pro_m', env)).toEqual({
        plan: 'PRO',
        interval: 'MONTHLY',
      });
      expect(planForStripePriceId('price_max_y', env)).toEqual({ plan: 'MAX', interval: 'YEARLY' });
      expect(planForStripePriceId('price_ess_m', env)).toEqual({
        plan: 'ESSENTIAL',
        interval: 'MONTHLY',
      });
    });

    it('devuelve null si el priceId no está mapeado', () => {
      expect(planForStripePriceId('price_unknown', env)).toBeNull();
    });

    it('devuelve null si env está vacío', () => {
      expect(planForStripePriceId('price_pro_m', {} as NodeJS.ProcessEnv)).toBeNull();
    });
  });
});
