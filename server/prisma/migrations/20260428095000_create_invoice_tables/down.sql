-- DOWN para 20260428095000_create_invoice_tables
-- Borra invoices/invoice_lines/invoice_series/payment_transactions/plans
-- y deshace los cambios en contracts y payments.

DROP TABLE IF EXISTS "invoice_lines"         CASCADE;
DROP TABLE IF EXISTS "invoices"              CASCADE;
DROP TABLE IF EXISTS "invoice_series"        CASCADE;
DROP TABLE IF EXISTS "payment_transactions"  CASCADE;
DROP TABLE IF EXISTS "plans"                 CASCADE;

ALTER TABLE "contracts" DROP COLUMN IF EXISTS "irpf_rate";
ALTER TABLE "contracts" DROP COLUMN IF EXISTS "plan_id";

ALTER TABLE "payments" DROP COLUMN IF EXISTS "irpf_amount";
ALTER TABLE "payments" DROP COLUMN IF EXISTS "amount_due";
ALTER TABLE "payments" DROP COLUMN IF EXISTS "amount_gross";

DO $$ BEGIN
  ALTER TABLE "payments" RENAME COLUMN "amount_paid" TO "paid_amount";
EXCEPTION WHEN undefined_column THEN null;
END $$;
DO $$ BEGIN
  ALTER TABLE "payments" RENAME COLUMN "amount_net" TO "amount";
EXCEPTION WHEN undefined_column THEN null;
END $$;

DROP TYPE IF EXISTS "InvoiceStatus";
DROP TYPE IF EXISTS "PaymentMethod";
