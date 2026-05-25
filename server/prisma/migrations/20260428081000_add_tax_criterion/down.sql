-- DOWN para 20260428081000_add_tax_criterion
ALTER TABLE "tenants" DROP COLUMN IF EXISTS "tax_criterion";
DROP TYPE IF EXISTS "TaxCriterion";
