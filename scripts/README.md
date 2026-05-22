# `scripts/` — Scripts operativos de Gainora

Scripts bash que se ejecutan fuera del flujo normal de Node (cron, CI, recovery
operativo). Vive en la raíz del repo para que git lo trackee — `server/scripts/`
está en `.gitignore` por convenio de la carpeta del backend.

## Scripts disponibles

### `verify-migration-down.sh`

Valida que el bloque `-- ROLLBACK:` de la última migration Prisma:

1. Restaura el schema al estado anterior tras aplicarse.
2. Permite re-aplicar la migration up sin error.
3. Deja el schema idéntico a `prisma/schema.prisma`.

Política completa en [`MIGRATIONS.md`](../MIGRATIONS.md) y entrada en [`DECISIONS.md`](../DECISIONS.md) (V1.2).

Uso local:

```bash
# Requiere Postgres corriendo (Docker compose o nativo)
./scripts/verify-migration-down.sh
```

Uso en CI (estricto):

```bash
FAIL_ON_MISSING=1 \
ADMIN_URL=postgresql://user:pass@host:5432/postgres \
  ./scripts/verify-migration-down.sh
```

## Convenciones

- Cada script ejecuta `set -euo pipefail` para fallar fast.
- Cada script tiene cabecera con sección "Lo que hace", "Uso" y referencia a la
  entrada de `DECISIONS.md` que lo justifica.
- Limpieza siempre vía `trap EXIT` — no dejar DBs temporales colgadas.
- Logs en español humano. Marcadores `[1/N]`, `[2/N]`... para que el output sea
  legible cuando se ejecuta desde CI.

## Pendientes (próximas sesiones)

- `retrofit-rollback-blocks.sh` — script semi-automático para añadir
  `-- ROLLBACK:` a las 13 migrations existentes. Ver `MIGRATIONS.md` para el
  inventario.
- `backup-restore-validation.sh` — corre el restore de un dump reciente en una
  DB temp y valida con queries de salud (ya implementado parcialmente como
  `server/scripts/backup-and-verify.sh`, falta moverlo aquí o documentar).
