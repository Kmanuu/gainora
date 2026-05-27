// ============================================================================
// billing.ts — Cliente para los endpoints /api/v1/billing
// ============================================================================

import { api } from './api';
import type { Plan } from '../../../shared/features';

export type BillingInterval = 'MONTHLY' | 'YEARLY';

export type SubscriptionStatus =
  | 'TRIALING'
  | 'ACTIVE'
  | 'PAST_DUE'
  | 'CANCELED'
  | 'INCOMPLETE'
  | 'PAUSED';

export interface BillingMeResponse {
  plan: Plan;
  status: SubscriptionStatus;
  interval: BillingInterval;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  trialEndsAt: string | null;
  hasStripeCustomer: boolean;
  features: Record<string, boolean>;
  limits: {
    invoicesPerMonth: number;
    clients: number;
    aiQuestionsPerMonth: number;
    storageMb: number;
    asesorClients: number;
  };
  pricing: {
    priceCentsMonthly: number;
    priceCentsYearly: number;
    anchorCentsMonthly: number;
  };
}

export function getBillingMe(): Promise<BillingMeResponse> {
  return api.get<BillingMeResponse>('/v1/billing/me');
}

export function startCheckout(args: {
  plan: Exclude<Plan, 'FREE'>;
  interval: BillingInterval;
  trialDays?: number;
}): Promise<{ url: string; sessionId: string }> {
  return api.post('/v1/billing/checkout', args);
}

export function openPortal(returnUrl?: string): Promise<{ url: string }> {
  return api.post('/v1/billing/portal', returnUrl ? { returnUrl } : {});
}
