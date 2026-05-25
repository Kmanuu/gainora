-- DOWN para 20260521100230_add_idempotency_keys
DROP INDEX IF EXISTS "idempotency_keys_expires_at_idx";
DROP INDEX IF EXISTS "idempotency_keys_tenant_id_scope_key_idx";
DROP TABLE IF EXISTS "idempotency_keys" CASCADE;
