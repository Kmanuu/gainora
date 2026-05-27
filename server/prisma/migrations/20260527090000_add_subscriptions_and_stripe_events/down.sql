-- DOWN para 20260527090000_add_subscriptions_and_stripe_events
DROP INDEX IF EXISTS "stripe_events_type_idx";
DROP TABLE IF EXISTS "stripe_events" CASCADE;

DROP INDEX IF EXISTS "subscriptions_stripe_customer_id_idx";
DROP INDEX IF EXISTS "subscriptions_stripe_subscription_id_key";
DROP INDEX IF EXISTS "subscriptions_tenant_id_key";
DROP TABLE IF EXISTS "subscriptions" CASCADE;

DROP TYPE IF EXISTS "BillingInterval";
DROP TYPE IF EXISTS "SubscriptionStatus";
DROP TYPE IF EXISTS "SubscriptionPlan";
