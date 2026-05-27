import Stripe from 'stripe';

/// Abstracción sobre Stripe SDK para poder:
///   - testear billingService sin tocar Stripe (MockStripeProvider).
///   - cambiar a Paddle/LemonSqueezy en el futuro sin refactor profundo.
///
/// Solo expone lo que necesita el servicio. No es un wrapper completo.

export interface CheckoutSessionInput {
  customerId: string | null; // null → Stripe crea uno y lo asocia
  customerEmail: string;
  priceId: string;
  tenantId: string;
  successUrl: string;
  cancelUrl: string;
  /// Trial en días (solo aplica si tenant no ha usado nunca trial).
  trialDays?: number;
}

export interface CheckoutSessionOutput {
  sessionId: string;
  url: string;
}

export interface PortalSessionInput {
  customerId: string;
  returnUrl: string;
}

export interface PortalSessionOutput {
  url: string;
}

export interface SubscriptionSnapshot {
  stripeSubscriptionId: string;
  stripeCustomerId: string;
  priceId: string;
  status:
    | 'trialing'
    | 'active'
    | 'past_due'
    | 'canceled'
    | 'incomplete'
    | 'incomplete_expired'
    | 'unpaid'
    | 'paused';
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  trialEnd: Date | null;
  /// `metadata.tenantId` que pusimos al crear el customer/session.
  tenantId: string | null;
}

export interface IStripeProvider {
  createCustomer(input: { email: string; tenantId: string; tenantName: string }): Promise<string>;
  createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSessionOutput>;
  createPortalSession(input: PortalSessionInput): Promise<PortalSessionOutput>;
  /// Lanza si la firma no valida. Devuelve el evento parseado.
  parseWebhookEvent(rawBody: Buffer, signatureHeader: string): Stripe.Event;
  /// Lee el estado fresco desde Stripe (no del payload del webhook).
  /// Usado para sincronizar tras checkout.session.completed.
  getSubscription(subscriptionId: string): Promise<SubscriptionSnapshot>;
}

/// Stripe real. Requiere STRIPE_SECRET_KEY y STRIPE_WEBHOOK_SECRET.
export class RealStripeProvider implements IStripeProvider {
  private readonly client: Stripe;
  private readonly webhookSecret: string;

  constructor(opts: {
    secretKey: string;
    webhookSecret: string;
    apiVersion?: Stripe.LatestApiVersion;
  }) {
    this.client = new Stripe(opts.secretKey, {
      apiVersion: opts.apiVersion,
      typescript: true,
    });
    this.webhookSecret = opts.webhookSecret;
  }

  async createCustomer(input: {
    email: string;
    tenantId: string;
    tenantName: string;
  }): Promise<string> {
    const customer = await this.client.customers.create({
      email: input.email,
      name: input.tenantName,
      metadata: { tenantId: input.tenantId },
    });
    return customer.id;
  }

  async createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSessionOutput> {
    const session = await this.client.checkout.sessions.create({
      mode: 'subscription',
      customer: input.customerId ?? undefined,
      customer_email: input.customerId ? undefined : input.customerEmail,
      line_items: [{ price: input.priceId, quantity: 1 }],
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      allow_promotion_codes: true,
      subscription_data: {
        metadata: { tenantId: input.tenantId },
        trial_period_days: input.trialDays,
      },
      metadata: { tenantId: input.tenantId },
      billing_address_collection: 'required',
      tax_id_collection: { enabled: true },
    });
    if (!session.url) {
      throw new Error('Stripe no devolvió URL de checkout');
    }
    return { sessionId: session.id, url: session.url };
  }

  async createPortalSession(input: PortalSessionInput): Promise<PortalSessionOutput> {
    const session = await this.client.billingPortal.sessions.create({
      customer: input.customerId,
      return_url: input.returnUrl,
    });
    return { url: session.url };
  }

  parseWebhookEvent(rawBody: Buffer, signatureHeader: string): Stripe.Event {
    return this.client.webhooks.constructEvent(rawBody, signatureHeader, this.webhookSecret);
  }

  async getSubscription(subscriptionId: string): Promise<SubscriptionSnapshot> {
    const sub = await this.client.subscriptions.retrieve(subscriptionId);
    return mapStripeSubscriptionToSnapshot(sub);
  }
}

export function mapStripeSubscriptionToSnapshot(sub: Stripe.Subscription): SubscriptionSnapshot {
  const firstItem = sub.items.data[0];
  if (!firstItem) {
    throw new Error(`Subscription ${sub.id} sin items.data`);
  }
  const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  // En API recientes, current_period_end vive en el item, no en la subscription
  const periodEndUnix = (firstItem as unknown as { current_period_end?: number })
    .current_period_end;
  const trialEndUnix = sub.trial_end;
  return {
    stripeSubscriptionId: sub.id,
    stripeCustomerId: customerId,
    priceId: firstItem.price.id,
    status: sub.status as SubscriptionSnapshot['status'],
    currentPeriodEnd: typeof periodEndUnix === 'number' ? new Date(periodEndUnix * 1000) : null,
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    trialEnd: typeof trialEndUnix === 'number' ? new Date(trialEndUnix * 1000) : null,
    tenantId: (sub.metadata?.tenantId as string | undefined) ?? null,
  };
}

/// Mock determinista para tests. Cada método registra su llamada para
/// permitir asertar en los tests qué se invocó con qué argumentos.
export class MockStripeProvider implements IStripeProvider {
  public calls: Array<{ method: string; args: unknown }> = [];
  public customers: Array<{ id: string; email: string; tenantId: string }> = [];
  public sessions: Map<string, CheckoutSessionInput> = new Map();
  public subscriptions: Map<string, SubscriptionSnapshot> = new Map();
  public webhookSecret = 'whsec_test_mock';

  private nextId = 1;

  async createCustomer(input: {
    email: string;
    tenantId: string;
    tenantName: string;
  }): Promise<string> {
    this.calls.push({ method: 'createCustomer', args: input });
    const id = `cus_mock_${this.nextId++}`;
    this.customers.push({ id, email: input.email, tenantId: input.tenantId });
    return id;
  }

  async createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSessionOutput> {
    this.calls.push({ method: 'createCheckoutSession', args: input });
    const sessionId = `cs_test_${this.nextId++}`;
    this.sessions.set(sessionId, input);
    return { sessionId, url: `https://checkout.stripe.com/c/pay/${sessionId}` };
  }

  async createPortalSession(input: PortalSessionInput): Promise<PortalSessionOutput> {
    this.calls.push({ method: 'createPortalSession', args: input });
    return { url: `https://billing.stripe.com/p/session/${input.customerId}` };
  }

  parseWebhookEvent(rawBody: Buffer, signatureHeader: string): Stripe.Event {
    this.calls.push({ method: 'parseWebhookEvent', args: { signatureHeader } });
    // En tests, el "raw body" es JSON serializado y la firma debe ser
    // exactamente nuestro secreto mock. Esto NO es seguro y solo vale para tests.
    if (signatureHeader !== this.webhookSecret) {
      throw new Error('Invalid webhook signature (mock)');
    }
    return JSON.parse(rawBody.toString('utf-8')) as Stripe.Event;
  }

  async getSubscription(subscriptionId: string): Promise<SubscriptionSnapshot> {
    this.calls.push({ method: 'getSubscription', args: { subscriptionId } });
    const snap = this.subscriptions.get(subscriptionId);
    if (!snap) {
      throw new Error(`Mock no tiene subscription ${subscriptionId}`);
    }
    return snap;
  }

  /// Helper de tests: registra una subscription que getSubscription devolverá.
  __seedSubscription(snap: SubscriptionSnapshot): void {
    this.subscriptions.set(snap.stripeSubscriptionId, snap);
  }
}
