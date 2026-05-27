import type {
  PrismaClient,
  Subscription,
  SubscriptionPlan,
  SubscriptionStatus,
  BillingInterval,
} from '@prisma/client';
import type Stripe from 'stripe';
import { planForStripePriceId, resolveStripePriceId } from './planConfig';
import {
  IStripeProvider,
  SubscriptionSnapshot,
  mapStripeSubscriptionToSnapshot,
} from './stripeProvider';

/// Mapeo del status de Stripe (lowercase con underscore) al enum Prisma.
/// `incomplete_expired` y `unpaid` se tratan como CANCELED para no
/// proliferar estados raros que el resto del código tenga que ramificar.
export function mapStripeStatusToPrisma(
  stripeStatus: SubscriptionSnapshot['status'],
): SubscriptionStatus {
  switch (stripeStatus) {
    case 'trialing':
      return 'TRIALING';
    case 'active':
      return 'ACTIVE';
    case 'past_due':
      return 'PAST_DUE';
    case 'canceled':
    case 'incomplete_expired':
    case 'unpaid':
      return 'CANCELED';
    case 'incomplete':
      return 'INCOMPLETE';
    case 'paused':
      return 'PAUSED';
  }
}

export interface BillingDeps {
  prisma: PrismaClient;
  stripe: IStripeProvider;
  env?: NodeJS.ProcessEnv;
}

/// Devuelve la Subscription del tenant, creándola FREE si no existe.
/// Nunca debe lanzar — es idempotente.
export async function ensureSubscriptionRow(
  deps: BillingDeps,
  tenantId: string,
): Promise<Subscription> {
  const existing = await deps.prisma.subscription.findUnique({ where: { tenantId } });
  if (existing) return existing;
  return deps.prisma.subscription.create({
    data: { tenantId, plan: 'FREE', status: 'ACTIVE' },
  });
}

/// Si el tenant no tiene stripeCustomerId, lo crea en Stripe y lo persiste.
/// Devuelve siempre un customerId válido.
export async function ensureStripeCustomer(
  deps: BillingDeps,
  args: { tenantId: string; tenantName: string; userEmail: string },
): Promise<string> {
  const sub = await ensureSubscriptionRow(deps, args.tenantId);
  if (sub.stripeCustomerId) return sub.stripeCustomerId;

  const customerId = await deps.stripe.createCustomer({
    email: args.userEmail,
    tenantId: args.tenantId,
    tenantName: args.tenantName,
  });

  await deps.prisma.subscription.update({
    where: { tenantId: args.tenantId },
    data: { stripeCustomerId: customerId },
  });

  return customerId;
}

export interface StartCheckoutInput {
  tenantId: string;
  tenantName: string;
  userEmail: string;
  plan: SubscriptionPlan;
  interval: BillingInterval;
  successUrl: string;
  cancelUrl: string;
  trialDays?: number;
}

export class BillingError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'BillingError';
  }
}

export async function startCheckout(
  deps: BillingDeps,
  input: StartCheckoutInput,
): Promise<{ url: string; sessionId: string }> {
  if (input.plan === 'FREE') {
    throw new BillingError('CANNOT_CHECKOUT_FREE', 'No se hace checkout para el plan FREE.');
  }
  const priceId = resolveStripePriceId(input.plan, input.interval, deps.env);
  if (!priceId) {
    throw new BillingError(
      'PRICE_NOT_CONFIGURED',
      `Falta el price_id de Stripe para ${input.plan} ${input.interval} (revisa env vars STRIPE_PRICE_*).`,
    );
  }
  const customerId = await ensureStripeCustomer(deps, {
    tenantId: input.tenantId,
    tenantName: input.tenantName,
    userEmail: input.userEmail,
  });
  return deps.stripe.createCheckoutSession({
    customerId,
    customerEmail: input.userEmail,
    priceId,
    tenantId: input.tenantId,
    successUrl: input.successUrl,
    cancelUrl: input.cancelUrl,
    trialDays: input.trialDays,
  });
}

export async function startPortal(
  deps: BillingDeps,
  args: { tenantId: string; returnUrl: string },
): Promise<{ url: string }> {
  const sub = await deps.prisma.subscription.findUnique({ where: { tenantId: args.tenantId } });
  if (!sub?.stripeCustomerId) {
    throw new BillingError(
      'NO_CUSTOMER',
      'Este tenant aún no es cliente de Stripe (nunca completó un checkout).',
    );
  }
  return deps.stripe.createPortalSession({
    customerId: sub.stripeCustomerId,
    returnUrl: args.returnUrl,
  });
}

/// Aplica un snapshot de Stripe a la fila de Subscription del tenant.
/// Idempotente: llamado N veces con el mismo snapshot deja el mismo estado.
export async function applySubscriptionSnapshot(
  deps: BillingDeps,
  snapshot: SubscriptionSnapshot,
): Promise<Subscription> {
  if (!snapshot.tenantId) {
    throw new BillingError(
      'MISSING_TENANT_METADATA',
      `Subscription ${snapshot.stripeSubscriptionId} sin metadata.tenantId — no podemos asignarla a ningún tenant.`,
    );
  }
  const mapped = planForStripePriceId(snapshot.priceId, deps.env);
  if (!mapped) {
    throw new BillingError(
      'UNKNOWN_PRICE',
      `priceId ${snapshot.priceId} no está mapeado a ningún plan (revisa STRIPE_PRICE_* env vars).`,
    );
  }
  return deps.prisma.subscription.upsert({
    where: { tenantId: snapshot.tenantId },
    create: {
      tenantId: snapshot.tenantId,
      stripeCustomerId: snapshot.stripeCustomerId,
      stripeSubscriptionId: snapshot.stripeSubscriptionId,
      plan: mapped.plan,
      interval: mapped.interval,
      status: mapStripeStatusToPrisma(snapshot.status),
      currentPeriodEnd: snapshot.currentPeriodEnd,
      cancelAtPeriodEnd: snapshot.cancelAtPeriodEnd,
      trialEndsAt: snapshot.trialEnd,
    },
    update: {
      stripeCustomerId: snapshot.stripeCustomerId,
      stripeSubscriptionId: snapshot.stripeSubscriptionId,
      plan: mapped.plan,
      interval: mapped.interval,
      status: mapStripeStatusToPrisma(snapshot.status),
      currentPeriodEnd: snapshot.currentPeriodEnd,
      cancelAtPeriodEnd: snapshot.cancelAtPeriodEnd,
      trialEndsAt: snapshot.trialEnd,
    },
  });
}

/// Cancelación dura desde Stripe: pasamos la fila a CANCELED y limpiamos
/// el stripeSubscriptionId. Mantenemos el customerId por si vuelve.
export async function applySubscriptionDeleted(
  deps: BillingDeps,
  args: { tenantId: string; stripeSubscriptionId: string },
): Promise<void> {
  await deps.prisma.subscription.updateMany({
    where: { tenantId: args.tenantId, stripeSubscriptionId: args.stripeSubscriptionId },
    data: {
      plan: 'FREE',
      status: 'CANCELED',
      stripeSubscriptionId: null,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
      trialEndsAt: null,
      interval: 'MONTHLY',
    },
  });
}

/// Procesa un evento Stripe parseado. Idempotente vía StripeEvent.id PK.
///
/// Eventos manejados:
///   - checkout.session.completed → primera sincronización con getSubscription
///   - customer.subscription.created / .updated → applySubscriptionSnapshot
///   - customer.subscription.deleted → applySubscriptionDeleted
///   - invoice.payment_failed → PAST_DUE (vía applySubscriptionSnapshot indirectamente)
///
/// Los demás eventos se registran y se ignoran.
export async function handleWebhookEvent(
  deps: BillingDeps,
  event: Stripe.Event,
): Promise<{ processed: boolean; reason?: string }> {
  // Idempotency: insertar el event.id como PK fallará si ya está.
  try {
    await deps.prisma.stripeEvent.create({
      data: {
        id: event.id,
        type: event.type,
        payload: event as unknown as object,
      },
    });
  } catch (err: unknown) {
    // P2002 = Unique constraint failed → ya procesado.
    if (isPrismaUniqueError(err)) {
      return { processed: false, reason: 'already_processed' };
    }
    throw err;
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const subId =
        typeof session.subscription === 'string' ? session.subscription : session.subscription?.id;
      if (!subId) return { processed: false, reason: 'no_subscription_on_checkout' };
      const snapshot = await deps.stripe.getSubscription(subId);
      // Si el snapshot no tiene tenantId en metadata, intentamos leerlo de la session.
      if (!snapshot.tenantId && session.metadata?.tenantId) {
        snapshot.tenantId = session.metadata.tenantId;
      }
      await applySubscriptionSnapshot(deps, snapshot);
      return { processed: true };
    }
    case 'customer.subscription.created':
    case 'customer.subscription.updated': {
      const sub = event.data.object as Stripe.Subscription;
      const snapshot = mapStripeSubscriptionToSnapshot(sub);
      await applySubscriptionSnapshot(deps, snapshot);
      return { processed: true };
    }
    case 'customer.subscription.deleted': {
      const sub = event.data.object as Stripe.Subscription;
      const tenantId = (sub.metadata?.tenantId as string | undefined) ?? null;
      if (!tenantId) return { processed: false, reason: 'no_tenant_metadata' };
      await applySubscriptionDeleted(deps, {
        tenantId,
        stripeSubscriptionId: sub.id,
      });
      return { processed: true };
    }
    case 'invoice.payment_failed': {
      // Stripe enviará también customer.subscription.updated con status=past_due,
      // pero por defensa actualizamos aquí también si llega antes.
      const inv = event.data.object as Stripe.Invoice;
      const subId =
        typeof (inv as unknown as { subscription?: string | Stripe.Subscription }).subscription ===
        'string'
          ? (inv as unknown as { subscription: string }).subscription
          : null;
      if (!subId) return { processed: false, reason: 'no_subscription_on_invoice' };
      const snapshot = await deps.stripe.getSubscription(subId);
      await applySubscriptionSnapshot(deps, snapshot);
      return { processed: true };
    }
    default:
      return { processed: false, reason: 'ignored_event_type' };
  }
}

function isPrismaUniqueError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code: unknown }).code === 'P2002'
  );
}
