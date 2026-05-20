# Estado de Gainora

> Foto del momento actual. Lo actualizo (Claude) en cada milestone.

**Última actualización:** 2026-05-20 — setup local completado

---

## Meta del día

🎯 **SETUP** — Infraestructura completa de trabajo autónomo.

## En curso

✅ Setup local terminado. **Esperando 4 pasos manuales del usuario** (ver abajo).

## Pasos del setup

- [x] 1. Init git en horaspro/ + .gitignore robusto
- [x] 2. Top-level package.json con scripts unificados
- [x] 3. Los 5 archivos vivos (STATUS, BACKLOG, DECISIONS, CHANGELOG, MESSAGES)
- [x] 4. Prettier + EditorConfig (ESLint del client ya estaba)
- [x] 5. Husky + lint-staged → pre-commit hooks funcionando
- [x] 6. ~~Vitest en client~~ — diferido. Server ya tiene Vitest. Client tendrá Vitest cuando ataquemos su primer test unitario (no bloqueante).
- [x] 7. GitHub Actions workflow CI completo (lint + test-server + Postgres service + build-client + E2E Playwright en main/PR)
- [x] 8. GitHub Actions cron diario 19:00 UTC (21:00 Madrid CEST) + weekly domingo 08:00 UTC (10:00 Madrid)
- [x] 9. Scripts Resend para email diario/semanal listos (.github/scripts/)
- [x] 10. Primer commit local hecho (`0a80d64`)

## Pasos manuales pendientes del usuario (4)

1. **`gh auth login`** en terminal (proceso interactivo)
2. **Crear repo `gainora` en GitHub y pushear** — un solo comando una vez autenticado
3. **Cuenta Resend gratis** + meter API key como secret en GitHub
4. **Autorizar Claude GitHub App** + activar Routines en el panel de Anthropic

Instrucciones detalladas en el chat (Claude las soltó al terminar el setup).

## Bloqueos técnicos

Ninguno.

## Tests pasando

N/A todavía — primer test CI corre cuando se haga el primer push al repo de GitHub.

## Últimos commits

- `0a80d64` chore: setup inicial del repo y workflow autónomo

---

## Próximo objetivo después de los pasos manuales

**Fase 0 del backlog**: arreglar lo simple antes de añadir lo ambicioso.

1. Sincronización factura↔cobro (BUG actual)
2. Política de validación de fechas
3. Numeración correlativa blindada
4. Estados de factura blindados
5. Auditoría cálculos 303/130
6. Mensajes de error humanos + validación inline

Ver [BACKLOG.md](./BACKLOG.md) para la lista completa priorizada.
