-- A0.2 del roadmap maestro: idempotency keys para endpoints críticos.
-- Evita el bug clásico "doble-click crea dos facturas con dos números
-- correlativos consecutivos". El cliente envía un UUID en el header
-- `Idempotency-Key` y el servidor garantiza ejecutar la operación solo
-- una vez por (tenant, scope, key) durante 24h.

CREATE TABLE "idempotency_keys" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "scope" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "status_code" INTEGER NOT NULL,
  "response_body" JSONB NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "idempotency_keys_tenant_id_scope_key_idx"
  ON "idempotency_keys"("tenant_id", "scope", "key");

CREATE INDEX "idempotency_keys_expires_at_idx"
  ON "idempotency_keys"("expires_at");
