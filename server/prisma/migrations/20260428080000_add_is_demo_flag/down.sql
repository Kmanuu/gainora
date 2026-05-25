-- DOWN para 20260428080000_add_is_demo_flag
ALTER TABLE "fixed_costs" DROP COLUMN IF EXISTS "is_demo";
ALTER TABLE "contracts"   DROP COLUMN IF EXISTS "is_demo";
ALTER TABLE "projects"    DROP COLUMN IF EXISTS "is_demo";
ALTER TABLE "clients"     DROP COLUMN IF EXISTS "is_demo";
