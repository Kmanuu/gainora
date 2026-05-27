-- Pagos Stripe (P0 hacia beta 5-jun-26).
--
-- Modelo Subscription:
--   1:1 con Tenant. Fuente de verdad para feature-gating.
--   FREE = no usa Stripe, fila puede existir solo para historial.
--   Demás planes = stripeCustomerId + stripeSubscriptionId no nulos.
--   Estados reflejan los de Stripe 1:1 para evitar drift.
--
-- Modelo StripeEvent:
--   Idempotencia de webhooks. PK = event.id de Stripe. Reintento del mismo
--   evento intenta insertar la misma PK → falla con duplicate key → se ignora.

CREATE TYPE "SubscriptionPlan" AS ENUM ('FREE', 'ESSENTIAL', 'PRO', 'MAX');

CREATE TYPE "SubscriptionStatus" AS ENUM (
  'TRIALING',
  'ACTIVE',
  'PAST_DUE',
  'CANCELED',
  'INCOMPLETE',
  'PAUSED'
);

CREATE TYPE "BillingInterval" AS ENUM ('MONTHLY', 'YEARLY');

CREATE TABLE "subscriptions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "stripe_customer_id" TEXT,
  "stripe_subscription_id" TEXT,
  "plan" "SubscriptionPlan" NOT NULL DEFAULT 'FREE',
  "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
  "interval" "BillingInterval" NOT NULL DEFAULT 'MONTHLY',
  "current_period_end" TIMESTAMP(3),
  "cancel_at_period_end" BOOLEAN NOT NULL DEFAULT FALSE,
  "trial_ends_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "subscriptions_tenant_id_fkey" FOREIGN KEY ("tenant_id")
    REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "subscriptions_tenant_id_key"
  ON "subscriptions"("tenant_id");

CREATE UNIQUE INDEX "subscriptions_stripe_subscription_id_key"
  ON "subscriptions"("stripe_subscription_id");

CREATE INDEX "subscriptions_stripe_customer_id_idx"
  ON "subscriptions"("stripe_customer_id");

CREATE TABLE "stripe_events" (
  "id" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "processed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "stripe_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "stripe_events_type_idx" ON "stripe_events"("type");
