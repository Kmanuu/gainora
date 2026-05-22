-- Migration: 20260522150000_add_audit_logs
-- V1.3 (Marcus): audit log genérico para writes. Independiente de
-- InvoiceAuditLog (específico Verifactu).

CREATE TABLE "audit_logs" (
    "id"            UUID         NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id"     UUID,
    "user_id"       UUID,
    "method"        TEXT         NOT NULL,
    "path"          TEXT         NOT NULL,
    "status_code"   INTEGER      NOT NULL,
    "duration_ms"   INTEGER      NOT NULL,
    "ip"            TEXT,
    "user_agent"    TEXT,
    "resource_id"   TEXT,
    "error_message" TEXT,
    "created_at"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "audit_logs_tenant_id_created_at_idx"
    ON "audit_logs"("tenant_id", "created_at");

CREATE INDEX "audit_logs_user_id_created_at_idx"
    ON "audit_logs"("user_id", "created_at");

CREATE INDEX "audit_logs_resource_id_idx"
    ON "audit_logs"("resource_id");

CREATE INDEX "audit_logs_created_at_idx"
    ON "audit_logs"("created_at");

-- ROLLBACK:
-- DROP INDEX IF EXISTS "audit_logs_created_at_idx";
-- DROP INDEX IF EXISTS "audit_logs_resource_id_idx";
-- DROP INDEX IF EXISTS "audit_logs_user_id_created_at_idx";
-- DROP INDEX IF EXISTS "audit_logs_tenant_id_created_at_idx";
-- DROP TABLE IF EXISTS "audit_logs";
