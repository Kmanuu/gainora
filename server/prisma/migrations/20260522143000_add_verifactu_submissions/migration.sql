-- Migration: 20260522143000_add_verifactu_submissions
-- M0.1 primera capa (Elena): tabla para registrar envíos Verifactu por
-- factura. Schema + payload builder; el envío SOAP real llegará después.

CREATE TYPE "VerifactuStatus" AS ENUM ('PENDING', 'SUBMITTED', 'VALIDATED', 'REJECTED', 'ERROR');

CREATE TABLE "verifactu_submissions" (
    "id"                UUID            NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id"         UUID            NOT NULL,
    "invoice_id"        UUID            NOT NULL,
    "status"            "VerifactuStatus" NOT NULL DEFAULT 'PENDING',
    "payload_xml"       TEXT            NOT NULL,
    "payload_hash"      VARCHAR(64)     NOT NULL,
    "response_xml"      TEXT,
    "rejection_reason"  TEXT,
    "attempts"          INTEGER         NOT NULL DEFAULT 0,
    "last_attempt_at"   TIMESTAMP(3),
    "submitted_at"      TIMESTAMP(3),
    "validated_at"      TIMESTAMP(3),
    "created_at"        TIMESTAMP(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"        TIMESTAMP(3)    NOT NULL,

    CONSTRAINT "verifactu_submissions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "verifactu_submissions_invoice_id_key"
    ON "verifactu_submissions"("invoice_id");

CREATE INDEX "verifactu_submissions_tenant_id_status_idx"
    ON "verifactu_submissions"("tenant_id", "status");

CREATE INDEX "verifactu_submissions_invoice_id_idx"
    ON "verifactu_submissions"("invoice_id");

-- ROLLBACK:
-- DROP INDEX IF EXISTS "verifactu_submissions_invoice_id_idx";
-- DROP INDEX IF EXISTS "verifactu_submissions_tenant_id_status_idx";
-- DROP INDEX IF EXISTS "verifactu_submissions_invoice_id_key";
-- DROP TABLE IF EXISTS "verifactu_submissions";
-- DROP TYPE IF EXISTS "VerifactuStatus";
