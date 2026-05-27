-- Verifactu real (P0 hacia beta + obligación legal AEAT 2025).
-- Cada factura puede tener múltiples submissions (reintentos). La fila
-- con status=ACCEPTED es la oficial frente a AEAT.

CREATE TYPE "VerifactuStatus" AS ENUM (
  'PENDING',
  'SENT',
  'ACCEPTED',
  'REJECTED',
  'ERROR'
);

CREATE TABLE "verifactu_submissions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "invoice_id" UUID NOT NULL,
  "status" "VerifactuStatus" NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "request_xml" TEXT,
  "response_xml" TEXT,
  "response_code" TEXT,
  "response_message" TEXT,
  "submitted_at" TIMESTAMP(3),
  "acknowledged_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "verifactu_submissions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "verifactu_submissions_invoice_id_fkey" FOREIGN KEY ("invoice_id")
    REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "verifactu_submissions_tenant_id_idx"
  ON "verifactu_submissions"("tenant_id");

CREATE INDEX "verifactu_submissions_invoice_id_idx"
  ON "verifactu_submissions"("invoice_id");

CREATE INDEX "verifactu_submissions_status_idx"
  ON "verifactu_submissions"("status");
