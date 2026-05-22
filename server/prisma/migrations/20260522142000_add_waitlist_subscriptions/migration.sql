-- Migration: 20260522142000_add_waitlist_subscriptions
-- Diego (P0 comercial): captura emails desde /pricing CTAs hasta que
-- Stripe Checkout esté integrado. Tabla simple, sin FK a tenant porque
-- el usuario aún no se ha registrado.

CREATE TABLE "waitlist_subscriptions" (
    "id"         UUID         NOT NULL DEFAULT gen_random_uuid(),
    "email"      TEXT         NOT NULL,
    "plan"       TEXT         NOT NULL,
    "cycle"      TEXT,
    "source"     TEXT,
    "notes"      TEXT,
    "notified"   BOOLEAN      NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "waitlist_subscriptions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "waitlist_subscriptions_email_plan_key"
    ON "waitlist_subscriptions"("email", "plan");

CREATE INDEX "waitlist_subscriptions_created_at_idx"
    ON "waitlist_subscriptions"("created_at");

-- ROLLBACK:
-- DROP INDEX IF EXISTS "waitlist_subscriptions_created_at_idx";
-- DROP INDEX IF EXISTS "waitlist_subscriptions_email_plan_key";
-- DROP TABLE IF EXISTS "waitlist_subscriptions";
