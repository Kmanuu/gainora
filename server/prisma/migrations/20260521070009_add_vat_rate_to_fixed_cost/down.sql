-- DOWN para 20260521070009_add_vat_rate_to_fixed_cost
ALTER TABLE "fixed_costs" DROP COLUMN IF EXISTS "vat_rate";
