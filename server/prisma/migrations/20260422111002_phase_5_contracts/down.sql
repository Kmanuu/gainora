-- DOWN para 20260422111002_phase_5_contracts
-- Baja la base completa de las tablas iniciales (fase 5 contratos).
-- ATENCIÓN: irreversible respecto a datos. Solo se ejecuta vía
-- scripts/migrate-down.ts con confirmación explícita.

-- Foreign keys se borran en cascada al hacer DROP TABLE.

DROP TABLE IF EXISTS "variable_costs" CASCADE;
DROP TABLE IF EXISTS "fixed_costs"    CASCADE;
DROP TABLE IF EXISTS "time_entries"   CASCADE;
DROP TABLE IF EXISTS "payments"       CASCADE;
DROP TABLE IF EXISTS "issues"         CASCADE;
DROP TABLE IF EXISTS "contracts"      CASCADE;
DROP TABLE IF EXISTS "clients"        CASCADE;
DROP TABLE IF EXISTS "projects"       CASCADE;
DROP TABLE IF EXISTS "users"          CASCADE;
DROP TABLE IF EXISTS "tenants"        CASCADE;

DROP TYPE IF EXISTS "PaymentStatus";
DROP TYPE IF EXISTS "MaintenanceMode";
DROP TYPE IF EXISTS "ContractStatus";
DROP TYPE IF EXISTS "ContractTier";
DROP TYPE IF EXISTS "BillingMode";
DROP TYPE IF EXISTS "Freq";
DROP TYPE IF EXISTS "Status";
DROP TYPE IF EXISTS "Role";
DROP TYPE IF EXISTS "Plan";
