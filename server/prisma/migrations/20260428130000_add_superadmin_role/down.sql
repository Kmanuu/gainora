-- DOWN para 20260428130000_add_superadmin_role
-- AVISO: Postgres NO permite quitar valores de un enum directamente.
-- Para revertir hay que (a) re-crear el tipo sin SUPERADMIN, (b) migrar
-- la columna, (c) borrar el tipo viejo, (d) renombrar el nuevo.
-- Si no hay filas con role='SUPERADMIN', esto es seguro.

DO $$
BEGIN
  -- Si no hay usuarios SUPERADMIN, recreamos el enum sin ese valor.
  IF NOT EXISTS (SELECT 1 FROM "users" WHERE "role" = 'SUPERADMIN') THEN
    ALTER TYPE "Role" RENAME TO "Role_old";
    CREATE TYPE "Role" AS ENUM ('OWNER', 'ADMIN', 'EMPLOYEE', 'VIEWER');
    ALTER TABLE "users"
      ALTER COLUMN "role" TYPE "Role"
      USING ("role"::text::"Role");
    DROP TYPE "Role_old";
  ELSE
    RAISE EXCEPTION 'No se puede revertir: existen usuarios con role=SUPERADMIN. Migrar primero esos usuarios.';
  END IF;
END $$;
