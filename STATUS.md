# Estado de Gainora

> Foto del momento actual. Lo actualizo (Claude) en cada milestone.

**Última actualización:** 2026-05-20

---

## Meta del día

🎯 **SETUP** — Montar infraestructura completa de trabajo autónomo: git + repo GitHub + archivos vivos + tests + CI/CD + Routines + emails Resend.

## En curso

🚧 Creando archivos vivos, configuración base y workflows de GitHub Actions.

## Pasos del setup (10)

- [ ] 1. Init git en horaspro/ + .gitignore robusto
- [ ] 2. Top-level package.json con workspaces + scripts unificados
- [ ] 3. Crear los 5 archivos vivos (STATUS, BACKLOG, DECISIONS, CHANGELOG, MESSAGES)
- [ ] 4. Configurar Prettier + ESLint (homogeneizar client y server)
- [ ] 5. Husky + lint-staged → pre-commit hooks
- [ ] 6. Añadir Vitest al client (server ya lo tiene)
- [ ] 7. GitHub Actions workflow: CI on push (lint + test + build)
- [ ] 8. GitHub Actions cron: daily report 21:00 + weekly Sunday 10:00
- [ ] 9. Script Resend para email diario/semanal
- [ ] 10. Primer commit local + instrucciones manuales para usuario (gh auth, crear repo, Resend, Claude GitHub App)

## Bloqueos

Ninguno técnico. Pendiente input usuario tras setup:

- Autenticación `gh auth login`
- Crear repo en GitHub (vía `gh repo create` una vez autenticado)
- Cuenta Resend gratis
- Autorizar Claude GitHub App
- Desactivar model training en settings Anthropic

## Tests pasando

N/A — todavía no hay test runner unificado. Después del setup: en cada push.

## Últimos commits

N/A — antes del primer commit.

---

## Próximo objetivo después del setup

**Fase 0 del backlog**: arreglar lo simple antes de añadir lo ambicioso.

1. Sincronización factura↔cobro (BUG actual)
2. Política de validación de fechas
3. Numeración correlativa blindada
4. Mensajes de error humanos + validación inline

Ver [BACKLOG.md](./BACKLOG.md) para la lista completa priorizada.
