import type { SubscriptionPlan, BillingInterval } from '@prisma/client';

/// Stripe-specific config para los 4 planes (precios, anchors, price IDs).
/// La autoridad de FEATURES y LIMITS vive en `../../../../shared/features.ts`
/// para mantener una sola fuente de verdad compartida con el frontend.
///
/// Acordado con el CEO el 2026-05-21 (ver memoria `project_pricing`).

export interface PlanPricing {
  key: SubscriptionPlan;
  name: string;
  priceCentsMonthly: number;
  priceCentsYearly: number; // mensualizado
  anchorCentsMonthly: number; // tachado psicológico
  stripePriceIdEnvMonthly: string | null; // null = no usa Stripe (FREE)
  stripePriceIdEnvYearly: string | null;
}

export const PLAN_CONFIG: Record<SubscriptionPlan, PlanPricing> = {
  FREE: {
    key: 'FREE',
    name: 'Free',
    priceCentsMonthly: 0,
    priceCentsYearly: 0,
    anchorCentsMonthly: 0,
    stripePriceIdEnvMonthly: null,
    stripePriceIdEnvYearly: null,
  },
  ESSENTIAL: {
    key: 'ESSENTIAL',
    name: 'Essential',
    priceCentsMonthly: 990,
    priceCentsYearly: 790,
    anchorCentsMonthly: 1990,
    stripePriceIdEnvMonthly: 'STRIPE_PRICE_ESSENTIAL_MONTHLY',
    stripePriceIdEnvYearly: 'STRIPE_PRICE_ESSENTIAL_YEARLY',
  },
  PRO: {
    key: 'PRO',
    name: 'Pro',
    priceCentsMonthly: 1990,
    priceCentsYearly: 1590,
    anchorCentsMonthly: 3990,
    stripePriceIdEnvMonthly: 'STRIPE_PRICE_PRO_MONTHLY',
    stripePriceIdEnvYearly: 'STRIPE_PRICE_PRO_YEARLY',
  },
  MAX: {
    key: 'MAX',
    name: 'Max',
    priceCentsMonthly: 4990,
    priceCentsYearly: 3990,
    anchorCentsMonthly: 9990,
    stripePriceIdEnvMonthly: 'STRIPE_PRICE_MAX_MONTHLY',
    stripePriceIdEnvYearly: 'STRIPE_PRICE_MAX_YEARLY',
  },
};

export const PLAN_ORDER: readonly SubscriptionPlan[] = ['FREE', 'ESSENTIAL', 'PRO', 'MAX'];

export function comparePlans(a: SubscriptionPlan, b: SubscriptionPlan): number {
  return PLAN_ORDER.indexOf(a) - PLAN_ORDER.indexOf(b);
}

export function isUpgrade(from: SubscriptionPlan, to: SubscriptionPlan): boolean {
  return comparePlans(to, from) > 0;
}

export function resolveStripePriceId(
  plan: SubscriptionPlan,
  interval: BillingInterval,
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  const cfg = PLAN_CONFIG[plan];
  const envKey = interval === 'YEARLY' ? cfg.stripePriceIdEnvYearly : cfg.stripePriceIdEnvMonthly;
  if (!envKey) return null;
  return env[envKey] ?? null;
}

/// Lookup inverso para webhooks: priceId → (plan, interval).
export function planForStripePriceId(
  priceId: string,
  env: NodeJS.ProcessEnv = process.env,
): { plan: SubscriptionPlan; interval: BillingInterval } | null {
  for (const plan of PLAN_ORDER) {
    const cfg = PLAN_CONFIG[plan];
    if (cfg.stripePriceIdEnvMonthly && env[cfg.stripePriceIdEnvMonthly] === priceId) {
      return { plan, interval: 'MONTHLY' };
    }
    if (cfg.stripePriceIdEnvYearly && env[cfg.stripePriceIdEnvYearly] === priceId) {
      return { plan, interval: 'YEARLY' };
    }
  }
  return null;
}
