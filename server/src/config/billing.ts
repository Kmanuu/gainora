import { env } from './env.js';
import { IStripeProvider, RealStripeProvider } from '../services/billing/stripeProvider.js';

/// Lazy singleton del provider Stripe. Devuelve null si la app no tiene
/// STRIPE_SECRET_KEY (modo demo sin pagos). Los endpoints /billing/* lo
/// usan para devolver 503 con un mensaje claro en ese caso.

let cached: IStripeProvider | null | undefined;

export function getStripeProvider(): IStripeProvider | null {
  if (cached !== undefined) return cached;
  if (!env.STRIPE_SECRET_KEY || !env.STRIPE_WEBHOOK_SECRET) {
    cached = null;
    return null;
  }
  cached = new RealStripeProvider({
    secretKey: env.STRIPE_SECRET_KEY,
    webhookSecret: env.STRIPE_WEBHOOK_SECRET,
  });
  return cached;
}

/// Permite inyectar un provider distinto desde tests sin tocar Stripe real.
export function __setStripeProviderForTests(provider: IStripeProvider | null): void {
  cached = provider;
}
