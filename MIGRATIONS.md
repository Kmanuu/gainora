# Migrations Gainora — política y guía operativa

> Política decidida el 2026-05-22 — ver entrada en `DECISIONS.md`.

## Stack

- **Postgres 16** local vía Docker (`docker-compose.yml`).
- **Prisma Migrate** para definición de schema y generación de SQL.
- **No usamos** Prisma Migrate Down — no es soportado oficialmente. Los rollbacks van con SQL escrito a mano.

## Reglas

### 1. Cada migration nueva incluye `-- ROLLBACK:` al final del `.sql`

Patrón obligatorio en cualquier migration que **añade columnas, tablas, índices, constraints, o modifica datos existentes**:

```sql
-- migration.sql

ALTER TABLE invoices
  ADD COLUMN previous_hash VARCHAR(64);

CREATE INDEX idx_invoices_previous_hash ON invoices(previous_hash);

-- ROLLBACK:
-- DROP INDEX IF EXISTS idx_invoices_previous_hash;
-- ALTER TABLE invoices DROP COLUMN IF EXISTS previous_hash;
```

El bloque `-- ROLLBACK:` empieza con esa línea exacta (lo busca el script de verificación).

### 2. Migrations en local: flujo estándar

```bash
# 1. Editar schema.prisma con el cambio.
# 2. Generar migration con un nombre descriptivo.
cd server
npx prisma migrate dev --name add_irpf_rate_to_tenant
# 3. Editar el .sql generado y AÑADIR el bloque -- ROLLBACK:
# 4. Reset y re-aplicar para verificar que está limpia.
npx prisma migrate reset
# 5. Correr tests:
npm run test
# 6. Commit con el .sql incluido el ROLLBACK.
```

### 3. Pre-deploy a producción (cuando llegue)

Antes de cada deploy con migration nueva:

```bash
# En staging con dump real de producción:
1. pg_restore dump_prod.sql → staging_db
2. npx prisma migrate deploy   # aplica
3. Tests integration verde     # confirma que la app sigue funcionando
4. psql -f extract_rollback.sql # aplica el -- ROLLBACK: (extraído del .sql)
5. Tests integration verde     # confirma que el rollback no rompe
```

### 4. Rollback operativo en producción

Si una migration recién aplicada rompe producción:

1. `vercel rollback` o equivalente — vuelve al deploy anterior del código.
2. Aplica el bloque `-- ROLLBACK:` manualmente en producción con `psql`:
   ```bash
   psql $DATABASE_URL <<EOF
   -- (pegar el bloque ROLLBACK: del .sql que falló)
   EOF
   ```
3. Avisa al CEO INMEDIATAMENTE — esta no es una operación silenciosa.
4. Crea PR "fix-migration-XXX" con la nueva migration corregida.

## Migrations existentes (auditoría retrospectiva)

Las 13 migrations en `server/prisma/migrations/` se crearon antes de esta política. Sus rollbacks NO están documentados — pendiente de retroceso (Verde P1, futura sesión).

Lista (en orden cronológico):

```
20260428080000_init
20260428081000_add_invoice_audit_log
20260428085000_add_tax_overrides_settings
20260428090000_add_is_investment
20260428095000_create_invoice_tables
20260428100000_verifactu_hash_chain
20260428110000_client_tax_regime
20260428120000_invoice_surcharge
20260428130000_add_superadmin_role
20260521070009_add_vat_rate_to_fixed_cost
20260521075043_add_rectification_reason
20260521100230_add_idempotency_keys
```

Para cada una, escribir el `-- ROLLBACK:` retrospectivo es trabajo de ~10 min cada uno. Se puede hacer en una sola sesión de 2h para todas las 13.

## Backups (V1.1, ya implementado)

`scripts/backup-db.sh` (PR #32) hace `pg_dump` con timestamp. Vive en `server/scripts/`. Validado el 2026-05-21.

El script de **restore validado** sigue pendiente — verificar que el dump se puede aplicar a una DB vacía sin error.

## Próximo (V1.2 código)

- `scripts/verify-migration-down.sh` — toma la última migration, extrae su `-- ROLLBACK:`, lo aplica a una DB temporal docker, vuelve a aplicar la migration up, corre `prisma db pull` y verifica que el schema coincide. CI puede llamarlo en cada PR que toque migrations.
- Audit retrospectivo de las 13 migrations existentes (añadir `-- ROLLBACK:` a cada una).
- Test integration en CI: "schema actual == prisma db pull" (detecta drift).

## Marcus aprobó esta política

_"Sin esto, el primer cliente real puede ver sus datos corrompidos si una migration mal escrita pasa a producción. La política sola no basta — el script de verificación es el siguiente paso obligatorio antes de cobrar a alguien."_
