-- DOWN para 20260428110000_client_tax_regime
ALTER TABLE "clients" DROP COLUMN IF EXISTS "has_surcharge";
ALTER TABLE "clients" DROP COLUMN IF EXISTS "tax_regime";
DROP TYPE IF EXISTS "TaxRegime";
