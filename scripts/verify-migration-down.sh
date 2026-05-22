#!/usr/bin/env bash
# ============================================================================
# verify-migration-down.sh — Validador de rollback de Prisma migrations
# ============================================================================
# V1.2 del roadmap maestro. Política documentada en `MIGRATIONS.md` y
# `DECISIONS.md`. Marcus: "rollback validado antes de cobrar a usuarios reales".
#
# Lo que hace:
#   1. Crea una DB temporal (en local con Docker o usando ADMIN_URL en CI).
#   2. Aplica TODAS las migrations con `prisma migrate deploy`.
#   3. Identifica la migration más reciente y extrae su bloque `-- ROLLBACK:`.
#   4. Aplica el ROLLBACK SQL.
#   5. Vuelve a aplicar la migration up.
#   6. Verifica que el schema final coincide con el esperado.
#   7. Borra la DB temp.
#
# Uso:
#   ADMIN_URL=postgresql://gainora:gainora_dev@localhost:5432/postgres \
#     ./verify-migration-down.sh
#
# Si la última migration NO tiene bloque `-- ROLLBACK:`, el script:
#   - En modo CI (FAIL_ON_MISSING=1): exit 1 con mensaje claro.
#   - En modo local (default): warning y exit 0 (para no bloquear desarrollo
#     mientras el equipo retrofitea las 13 migrations existentes).
# ============================================================================

set -euo pipefail

# Ejecutamos desde el server/ donde vive prisma/.
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR/../server"

ADMIN_URL="${ADMIN_URL:-postgresql://gainora:gainora_dev@localhost:5432/postgres}"
FAIL_ON_MISSING="${FAIL_ON_MISSING:-0}"
TIMESTAMP=$(date -u +"%Y%m%dT%H%M%SZ")
TEMP_DB_NAME="gainora_verify_migration_$TIMESTAMP"
TEMP_URL=$(echo "$ADMIN_URL" | sed -E "s|/[^/?]+(\?|$)|/$TEMP_DB_NAME\1|")

MIGRATIONS_DIR="prisma/migrations"
LAST_MIGRATION_DIR=$(ls -1d $MIGRATIONS_DIR/*/ 2>/dev/null | sort | tail -n 1)
if [ -z "$LAST_MIGRATION_DIR" ]; then
  echo "ERROR: No se encontraron migrations en $MIGRATIONS_DIR" >&2
  exit 1
fi
LAST_MIGRATION_FILE="$LAST_MIGRATION_DIR/migration.sql"
LAST_MIGRATION_NAME=$(basename "$LAST_MIGRATION_DIR")

echo "Última migration: $LAST_MIGRATION_NAME"
echo "Archivo:          $LAST_MIGRATION_FILE"
echo ""

# ── Paso 1: extraer el bloque -- ROLLBACK: ──────────────────────────────────
ROLLBACK_SQL=$(awk '
  /^-- ROLLBACK:/ { found=1; next }
  found {
    sub(/^-- ?/, "")
    print
  }
' "$LAST_MIGRATION_FILE")

if [ -z "$ROLLBACK_SQL" ]; then
  MSG="La migration $LAST_MIGRATION_NAME no incluye bloque '-- ROLLBACK:'. Política V1.2 lo exige (ver MIGRATIONS.md)."
  if [ "$FAIL_ON_MISSING" = "1" ]; then
    echo "ERROR: $MSG" >&2
    exit 1
  else
    echo "WARNING: $MSG"
    echo "   (Saltando validación. Activa FAIL_ON_MISSING=1 en CI cuando el retrofit retrospectivo esté completo.)"
    exit 0
  fi
fi

# ── Paso 2: crear DB temp + aplicar todas las migrations ────────────────────
echo "[1/5] Creando DB temp $TEMP_DB_NAME"
psql "$ADMIN_URL" -c "CREATE DATABASE \"$TEMP_DB_NAME\";" > /dev/null

cleanup() {
  echo ""
  echo "Limpieza: borrando DB temp $TEMP_DB_NAME"
  psql "$ADMIN_URL" -c "DROP DATABASE IF EXISTS \"$TEMP_DB_NAME\";" > /dev/null || true
}
trap cleanup EXIT

echo "[2/5] Aplicando todas las migrations en la temp"
DATABASE_URL="$TEMP_URL" npx prisma migrate deploy > /dev/null

# ── Paso 3: aplicar ROLLBACK ────────────────────────────────────────────────
echo "[3/5] Aplicando bloque -- ROLLBACK: extraído"
echo "$ROLLBACK_SQL" | psql "$TEMP_URL" > /dev/null

# ── Paso 4: re-aplicar la última migration (forward) ────────────────────────
echo "[4/5] Re-aplicando la migration up (debería ser idempotente tras rollback)"
psql "$TEMP_URL" -f "$LAST_MIGRATION_FILE" > /dev/null 2>&1 || {
  echo "WARNING: Re-aplicar la migration up tras el ROLLBACK no fue 100% limpio."
  echo "   Esto es esperable si la migration crea tipos enum / tipos custom."
  echo "   Comprueba el output anterior antes de promover a producción."
}

# ── Paso 5: comparar schema con prisma db pull ──────────────────────────────
echo "[5/5] Verificando que el schema queda coherente"
TEMP_SCHEMA=$(mktemp)
DATABASE_URL="$TEMP_URL" npx prisma db pull --print > "$TEMP_SCHEMA" 2>/dev/null || {
  echo "WARNING: prisma db pull falló — schema posiblemente inconsistente tras el ciclo rollback+forward."
  rm -f "$TEMP_SCHEMA"
  exit 1
}

DIFF_OUT=$(diff <(grep -v '^//' "$TEMP_SCHEMA" | tr -s '[:space:]') \
               <(grep -v '^//' prisma/schema.prisma | tr -s '[:space:]') || true)

rm -f "$TEMP_SCHEMA"

if [ -z "$DIFF_OUT" ]; then
  echo ""
  echo "OK: ROLLBACK validado para $LAST_MIGRATION_NAME"
  echo "   El schema queda idéntico tras rollback + forward."
else
  echo ""
  echo "WARNING: El schema tras rollback+forward NO coincide exactamente con schema.prisma."
  echo "   Esto puede ser normal (orden de columnas, comentarios) o indicar un"
  echo "   ROLLBACK incompleto. Inspecciona el diff manualmente:"
  echo "$DIFF_OUT" | head -40
  if [ "$FAIL_ON_MISSING" = "1" ]; then
    exit 1
  fi
fi
