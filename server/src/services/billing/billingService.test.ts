import type { Subscription, SubscriptionPlan } from '@prisma/client';
import type Stripe from 'stripe';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  BillingError,
  applySubscriptionSnapshot,
  ensureStripeCustomer,
  ensureSubscriptionRow,
  handleWebhookEvent,
  mapStripeStatusToPrisma,
  startCheckout,
  startPortal,
} from './billingService';
import { MockStripeProvider, SubscriptionSnapshot } from './stripeProvider';

// ─── Fake Prisma minimal ─────────────────────────────────────────────────

interface FakeRow extends Subscription {}

class FakePrisma {
  public subs: Map<string, FakeRow> = new Map(); // por tenantId
  public events: Set<string> = new Set();

  subscription = {
    findUnique: async ({ where }: { where: { tenantId: string } }) => {
      return this.subs.get(where.tenantId) ?? null;
    },
    create: async ({ data }: { data: Partial<FakeRow> & { tenantId: string } }) => {
      const row = this.buildRow({ ...data });
      this.subs.set(data.tenantId, row);
      return row;
    },
    update: async ({ where, data }: { where: { tenantId: string }; data: Partial<FakeRow> }) => {
      const existing = this.subs.get(where.tenantId);
      if (!existing) throw new Error('not found');
      const next = { ...existing, ...data, updatedAt: new Date() };
      this.subs.set(where.tenantId, next);
      return next;
    },
    upsert: async ({
      where,
      create,
      update,
    }: {
      where: { tenantId: string };
      create: Partial<FakeRow> & { tenantId: string };
      update: Partial<FakeRow>;
    }) => {
      const existing = this.subs.get(where.tenantId);
      if (existing) {
        const next = { ...existing, ...update, updatedAt: new Date() };
        this.subs.set(where.tenantId, next);
        return next;
      }
      const row = this.buildRow({ ...create });
      this.subs.set(create.tenantId, row);
      return row;
    },
    updateMany: async ({
      where,
      data,
    }: {
      where: { tenantId: string; stripeSubscriptionId?: string };
      data: Partial<FakeRow>;
    }) => {
      const existing = this.subs.get(where.tenantId);
      if (!existing) return { count: 0 };
      if (
        where.stripeSubscriptionId &&
        existing.stripeSubscriptionId !== where.stripeSubscriptionId
      ) {
        return { count: 0 };
      }
      this.subs.set(where.tenantId, { ...existing, ...data, updatedAt: new Date() });
      return { count: 1 };
    },
  };

  stripeEvent = {
    create: async ({ data }: { data: { id: string; type: string; payload: object } }) => {
      if (this.events.has(data.id)) {
        const err = new Error('Unique constraint failed') as Error & { code: string };
        err.code = 'P2002';
        throw err;
      }
      this.events.add(data.id);
      return { ...data, processedAt: new Date() };
    },
  };

  private buildRow(data: Partial<FakeRow> & { tenantId: string }): FakeRow {
    const now = new Date();
    return {
      id: `sub_row_${data.tenantId}`,
      tenantId: data.tenantId,
      stripeCustomerId: data.stripeCustomerId ?? null,
      stripeSubscriptionId: data.stripeSubscriptionId ?? null,
      plan: (data.plan ?? 'FREE') as SubscriptionPlan,
      status: data.status ?? 'ACTIVE',
      interval: data.interval ?? 'MONTHLY',
      currentPeriodEnd: data.currentPeriodEnd ?? null,
      cancelAtPeriodEnd: data.cancelAtPeriodEnd ?? false,
      trialEndsAt: data.trialEndsAt ?? null,
      createdAt: now,
      updatedAt: now,
    } as FakeRow;
  }
}

function makeDeps(env?: NodeJS.ProcessEnv) {
  const prisma = new FakePrisma();
  const stripe = new MockStripeProvider();
  // Convención de env por defecto
  const envWithPrices: NodeJS.ProcessEnv = {
    STRIPE_PRICE_ESSENTIAL_MONTHLY: 'price_ess_m',
    STRIPE_PRICE_ESSENTIAL_YEARLY: 'price_ess_y',
    STRIPE_PRICE_PRO_MONTHLY: 'price_pro_m',
    STRIPE_PRICE_PRO_YEARLY: 'price_pro_y',
    STRIPE_PRICE_MAX_MONTHLY: 'price_max_m',
    STRIPE_PRICE_MAX_YEARLY: 'price_max_y',
    ...env,
  };
  return { prisma, stripe, env: envWithPrices } as const;
}

// Cast helper para que Prisma fake encaje en el tipo (los tests no usan el resto del client).
function asDeps(d: ReturnType<typeof makeDeps>) {
  return {
    prisma: d.prisma as unknown as import('@prisma/client').PrismaClient,
    stripe: d.stripe,
    env: d.env,
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────

describe('mapStripeStatusToPrisma', () => {
  it('mapea los 8 estados de Stripe', () => {
    expect(mapStripeStatusToPrisma('trialing')).toBe('TRIALING');
    expect(mapStripeStatusToPrisma('active')).toBe('ACTIVE');
    expect(mapStripeStatusToPrisma('past_due')).toBe('PAST_DUE');
    expect(mapStripeStatusToPrisma('canceled')).toBe('CANCELED');
    expect(mapStripeStatusToPrisma('incomplete_expired')).toBe('CANCELED');
    expect(mapStripeStatusToPrisma('unpaid')).toBe('CANCELED');
    expect(mapStripeStatusToPrisma('incomplete')).toBe('INCOMPLETE');
    expect(mapStripeStatusToPrisma('paused')).toBe('PAUSED');
  });
});

describe('ensureSubscriptionRow', () => {
  it('crea fila FREE si no existe (idempotente)', async () => {
    const d = makeDeps();
    const row1 = await ensureSubscriptionRow(asDeps(d), 'tenant-1');
    expect(row1.plan).toBe('FREE');
    expect(row1.status).toBe('ACTIVE');
    const row2 = await ensureSubscriptionRow(asDeps(d), 'tenant-1');
    expect(row2.id).toBe(row1.id);
    expect(d.prisma.subs.size).toBe(1);
  });
});

describe('ensureStripeCustomer', () => {
  it('crea customer en Stripe la primera vez y persiste el id', async () => {
    const d = makeDeps();
    const id = await ensureStripeCustomer(asDeps(d), {
      tenantId: 't',
      tenantName: 'Acme',
      userEmail: 'ceo@acme.com',
    });
    expect(id).toMatch(/^cus_mock_/);
    expect(d.stripe.customers).toHaveLength(1);
    expect(d.prisma.subs.get('t')?.stripeCustomerId).toBe(id);
  });

  it('no recrea el customer si ya existe (idempotente)', async () => {
    const d = makeDeps();
    const id1 = await ensureStripeCustomer(asDeps(d), {
      tenantId: 't',
      tenantName: 'A',
      userEmail: 'a@a.com',
    });
    const id2 = await ensureStripeCustomer(asDeps(d), {
      tenantId: 't',
      tenantName: 'A',
      userEmail: 'a@a.com',
    });
    expect(id1).toBe(id2);
    expect(d.stripe.customers).toHaveLength(1);
  });
});

describe('startCheckout', () => {
  it('lanza si plan = FREE', async () => {
    const d = makeDeps();
    await expect(
      startCheckout(asDeps(d), {
        tenantId: 't',
        tenantName: 'A',
        userEmail: 'a@a.com',
        plan: 'FREE',
        interval: 'MONTHLY',
        successUrl: 's',
        cancelUrl: 'c',
      }),
    ).rejects.toMatchObject({ code: 'CANNOT_CHECKOUT_FREE' });
  });

  it('lanza si falta price_id en env', async () => {
    const d = makeDeps();
    // Borrar variable expresamente
    d.env.STRIPE_PRICE_PRO_MONTHLY = undefined;
    await expect(
      startCheckout(asDeps(d), {
        tenantId: 't',
        tenantName: 'A',
        userEmail: 'a@a.com',
        plan: 'PRO',
        interval: 'MONTHLY',
        successUrl: 's',
        cancelUrl: 'c',
      }),
    ).rejects.toMatchObject({ code: 'PRICE_NOT_CONFIGURED' });
  });

  it('crea checkout session con el price correcto y customer del tenant', async () => {
    const d = makeDeps();
    const out = await startCheckout(asDeps(d), {
      tenantId: 't1',
      tenantName: 'Acme',
      userEmail: 'ceo@acme.com',
      plan: 'PRO',
      interval: 'YEARLY',
      successUrl: 'https://app/ok',
      cancelUrl: 'https://app/x',
    });
    expect(out.sessionId).toMatch(/^cs_test_/);
    expect(out.url).toContain('checkout.stripe.com');
    const call = d.stripe.calls.find((c) => c.method === 'createCheckoutSession');
    expect(call).toBeDefined();
    expect((call!.args as { priceId: string }).priceId).toBe('price_pro_y');
    expect((call!.args as { tenantId: string }).tenantId).toBe('t1');
  });
});

describe('startPortal', () => {
  it('lanza NO_CUSTOMER si el tenant nunca pagó', async () => {
    const d = makeDeps();
    await expect(
      startPortal(asDeps(d), { tenantId: 't-novato', returnUrl: 'https://app/x' }),
    ).rejects.toMatchObject({ code: 'NO_CUSTOMER' });
  });

  it('devuelve URL del portal si hay customerId', async () => {
    const d = makeDeps();
    await ensureStripeCustomer(asDeps(d), { tenantId: 't', tenantName: 'A', userEmail: 'a@a.com' });
    const out = await startPortal(asDeps(d), { tenantId: 't', returnUrl: 'https://app/settings' });
    expect(out.url).toContain('billing.stripe.com');
  });
});

describe('applySubscriptionSnapshot', () => {
  const baseSnap: SubscriptionSnapshot = {
    stripeSubscriptionId: 'sub_123',
    stripeCustomerId: 'cus_999',
    priceId: 'price_pro_m',
    status: 'active',
    currentPeriodEnd: new Date('2026-06-27'),
    cancelAtPeriodEnd: false,
    trialEnd: null,
    tenantId: 't1',
  };

  it('crea fila si no existe y mapea plan correctamente', async () => {
    const d = makeDeps();
    const row = await applySubscriptionSnapshot(asDeps(d), baseSnap);
    expect(row.plan).toBe('PRO');
    expect(row.interval).toBe('MONTHLY');
    expect(row.status).toBe('ACTIVE');
    expect(row.stripeSubscriptionId).toBe('sub_123');
  });

  it('actualiza fila existente sin duplicar (idempotente)', async () => {
    const d = makeDeps();
    await applySubscriptionSnapshot(asDeps(d), baseSnap);
    await applySubscriptionSnapshot(asDeps(d), { ...baseSnap, status: 'past_due' });
    expect(d.prisma.subs.size).toBe(1);
    expect(d.prisma.subs.get('t1')?.status).toBe('PAST_DUE');
  });

  it('lanza MISSING_TENANT_METADATA si falta tenantId en metadata', async () => {
    const d = makeDeps();
    await expect(
      applySubscriptionSnapshot(asDeps(d), { ...baseSnap, tenantId: null }),
    ).rejects.toMatchObject({ code: 'MISSING_TENANT_METADATA' });
  });

  it('lanza UNKNOWN_PRICE si priceId no está mapeado', async () => {
    const d = makeDeps();
    await expect(
      applySubscriptionSnapshot(asDeps(d), { ...baseSnap, priceId: 'price_misterioso' }),
    ).rejects.toMatchObject({ code: 'UNKNOWN_PRICE' });
  });
});

describe('handleWebhookEvent', () => {
  it('procesa checkout.session.completed: lee subscription fresh y aplica snapshot', async () => {
    const d = makeDeps();
    d.stripe.__seedSubscription({
      stripeSubscriptionId: 'sub_new',
      stripeCustomerId: 'cus_new',
      priceId: 'price_pro_m',
      status: 'active',
      currentPeriodEnd: new Date('2026-06-30'),
      cancelAtPeriodEnd: false,
      trialEnd: null,
      tenantId: 't42',
    });
    const event = {
      id: 'evt_001',
      type: 'checkout.session.completed',
      data: {
        object: {
          subscription: 'sub_new',
          metadata: { tenantId: 't42' },
        },
      },
    } as unknown as Stripe.Event;
    const res = await handleWebhookEvent(asDeps(d), event);
    expect(res.processed).toBe(true);
    expect(d.prisma.subs.get('t42')?.plan).toBe('PRO');
  });

  it('idempotency: el mismo eventId no se procesa dos veces', async () => {
    const d = makeDeps();
    d.stripe.__seedSubscription({
      stripeSubscriptionId: 'sub_x',
      stripeCustomerId: 'cus_x',
      priceId: 'price_pro_m',
      status: 'active',
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
      trialEnd: null,
      tenantId: 't',
    });
    const event = {
      id: 'evt_dup',
      type: 'checkout.session.completed',
      data: { object: { subscription: 'sub_x', metadata: { tenantId: 't' } } },
    } as unknown as Stripe.Event;
    const r1 = await handleWebhookEvent(asDeps(d), event);
    const r2 = await handleWebhookEvent(asDeps(d), event);
    expect(r1.processed).toBe(true);
    expect(r2.processed).toBe(false);
    expect(r2.reason).toBe('already_processed');
  });

  it('procesa customer.subscription.updated leyendo el priceId del payload', async () => {
    const d = makeDeps();
    const event = {
      id: 'evt_upd',
      type: 'customer.subscription.updated',
      data: {
        object: {
          id: 'sub_42',
          customer: 'cus_42',
          status: 'past_due',
          cancel_at_period_end: true,
          trial_end: null,
          metadata: { tenantId: 't42' },
          items: {
            data: [
              {
                price: { id: 'price_max_y' },
                current_period_end: 1800000000,
              },
            ],
          },
        },
      },
    } as unknown as Stripe.Event;
    const res = await handleWebhookEvent(asDeps(d), event);
    expect(res.processed).toBe(true);
    const row = d.prisma.subs.get('t42')!;
    expect(row.plan).toBe('MAX');
    expect(row.interval).toBe('YEARLY');
    expect(row.status).toBe('PAST_DUE');
    expect(row.cancelAtPeriodEnd).toBe(true);
  });

  it('procesa customer.subscription.deleted: baja a FREE/CANCELED', async () => {
    const d = makeDeps();
    // Estado inicial: PRO activo
    await applySubscriptionSnapshot(asDeps(d), {
      stripeSubscriptionId: 'sub_kill',
      stripeCustomerId: 'cus_kill',
      priceId: 'price_pro_m',
      status: 'active',
      currentPeriodEnd: new Date(),
      cancelAtPeriodEnd: false,
      trialEnd: null,
      tenantId: 't9',
    });
    const event = {
      id: 'evt_del',
      type: 'customer.subscription.deleted',
      data: {
        object: {
          id: 'sub_kill',
          metadata: { tenantId: 't9' },
        },
      },
    } as unknown as Stripe.Event;
    const res = await handleWebhookEvent(asDeps(d), event);
    expect(res.processed).toBe(true);
    const row = d.prisma.subs.get('t9')!;
    expect(row.plan).toBe('FREE');
    expect(row.status).toBe('CANCELED');
    expect(row.stripeSubscriptionId).toBeNull();
  });

  it('ignora eventos de tipos no manejados pero los registra para idempotency', async () => {
    const d = makeDeps();
    const event = {
      id: 'evt_unknown',
      type: 'payment_intent.created',
      data: { object: {} },
    } as unknown as Stripe.Event;
    const res = await handleWebhookEvent(asDeps(d), event);
    expect(res.processed).toBe(false);
    expect(res.reason).toBe('ignored_event_type');
    // Pero sí debe haber registrado el event.id
    expect(d.prisma.events.has('evt_unknown')).toBe(true);
  });

  it('BillingError surfacea info estructurada (no opaca)', () => {
    const err = new BillingError('TEST', 'msg');
    expect(err.code).toBe('TEST');
    expect(err.message).toBe('msg');
    expect(err.name).toBe('BillingError');
  });
});
