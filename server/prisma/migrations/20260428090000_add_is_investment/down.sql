-- DOWN para 20260428090000_add_is_investment
ALTER TABLE "variable_costs" DROP COLUMN IF EXISTS "is_investment";
ALTER TABLE "fixed_costs"    DROP COLUMN IF EXISTS "is_investment";
