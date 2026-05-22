-- Migration: 20260522170000_add_asesor_b2b2c
-- Modo asesor B2B2C primera capa (Diego, TAM x10).
-- Añade rol ASESOR + tablas AsesorTenantAccess y AsesorInvitation.

-- Añadir valor al enum Role.
ALTER TYPE "Role" ADD VALUE 'ASESOR';

CREATE TABLE "asesor_tenant_access" (
    "id"             UUID         NOT NULL DEFAULT gen_random_uuid(),
    "asesor_user_id" UUID         NOT NULL,
    "tenant_id"      UUID         NOT NULL,
    "granted_by"     UUID,
    "permissions"    TEXT[]       NOT NULL DEFAULT '{}',
    "invite_message" TEXT,
    "accepted_at"    TIMESTAMP(3),
    "revoked_at"     TIMESTAMP(3),
    "created_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"     TIMESTAMP(3) NOT NULL,

    CONSTRAINT "asesor_tenant_access_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "asesor_tenant_access_asesor_user_id_tenant_id_key"
    ON "asesor_tenant_access"("asesor_user_id", "tenant_id");

CREATE INDEX "asesor_tenant_access_asesor_user_id_accepted_at_idx"
    ON "asesor_tenant_access"("asesor_user_id", "accepted_at");

CREATE INDEX "asesor_tenant_access_tenant_id_accepted_at_idx"
    ON "asesor_tenant_access"("tenant_id", "accepted_at");

CREATE TABLE "asesor_invitations" (
    "id"             UUID         NOT NULL DEFAULT gen_random_uuid(),
    "token"          TEXT         NOT NULL,
    "asesor_user_id" UUID         NOT NULL,
    "invited_email"  TEXT         NOT NULL,
    "invite_message" TEXT,
    "expires_at"     TIMESTAMP(3) NOT NULL,
    "accepted_at"    TIMESTAMP(3),
    "created_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "asesor_invitations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "asesor_invitations_token_key"
    ON "asesor_invitations"("token");

CREATE INDEX "asesor_invitations_asesor_user_id_idx"
    ON "asesor_invitations"("asesor_user_id");

CREATE INDEX "asesor_invitations_expires_at_idx"
    ON "asesor_invitations"("expires_at");

-- ROLLBACK:
-- DROP INDEX IF EXISTS "asesor_invitations_expires_at_idx";
-- DROP INDEX IF EXISTS "asesor_invitations_asesor_user_id_idx";
-- DROP INDEX IF EXISTS "asesor_invitations_token_key";
-- DROP TABLE IF EXISTS "asesor_invitations";
-- DROP INDEX IF EXISTS "asesor_tenant_access_tenant_id_accepted_at_idx";
-- DROP INDEX IF EXISTS "asesor_tenant_access_asesor_user_id_accepted_at_idx";
-- DROP INDEX IF EXISTS "asesor_tenant_access_asesor_user_id_tenant_id_key";
-- DROP TABLE IF EXISTS "asesor_tenant_access";
-- Postgres NO permite quitar valores de enums sin recrear el tipo. Si hay
-- que rollbackear ASESOR, hay que crear "Role_new" sin ASESOR, migrar la
-- columna users.role y descartar el viejo. Procedimiento manual:
--   1) UPDATE users SET role = 'EMPLOYEE' WHERE role = 'ASESOR';
--   2) CREATE TYPE "Role_new" AS ENUM ('SUPERADMIN','OWNER','ADMIN','EMPLOYEE','VIEWER');
--   3) ALTER TABLE users ALTER COLUMN role TYPE "Role_new" USING role::text::"Role_new";
--   4) DROP TYPE "Role";
--   5) ALTER TYPE "Role_new" RENAME TO "Role";
