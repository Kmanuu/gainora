-- DOWN para 20260521075043_add_rectification_reason
ALTER TABLE "invoices" DROP COLUMN IF EXISTS "rectification_reason";
DROP TYPE IF EXISTS "RectificationReason";
