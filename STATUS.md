# Estado de Gainora

> Foto del momento actual. Lo actualizo (Claude) en cada milestone.

**Última actualización:** 2026-05-20 — Routine nocturna #1

---

## Meta del día

🎯 **SETUP** — Infraestructura completa de trabajo autónomo.

## En curso

✅ Repo creado en `Kmanuu/gainora-app`. CI verde. Email diario funcionando.
**Esperando 2 pasos manuales del usuario** (Claude GitHub App + desactivar training).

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

## Pasos manuales completados ✅

1. ~~`gh auth login`~~ ✅ Autenticado como Kmanuu
2. ~~Crear repo y push~~ ✅ `Kmanuu/gainora-app` privado
3. ~~Resend + secrets~~ ✅ RESEND_API_KEY + REPORT_TO_EMAIL configurados, email de prueba recibido

## Pasos manuales completados (cont.) ✅

4. ~~Claude GitHub App~~ ✅ Instalada en `gainora-app`
5. ~~Desactivar model training~~ ✅
6. ~~Primera Routine nocturna~~ ✅ `Gainora — Nightly Auto-Coder` (trig_01Tgs5eLYdo1gXf47jBdepse), próximo run hoy 22:05 Madrid

## Deuda técnica conocida (post-setup, se arregla en Fase 0/1)

- **12** errores ESLint en client (eran 19; PR#4 los baja a 6 cuando se mergee; PR#5 elimina los 6 de ContractsTab)
- Tests E2E Playwright requieren config `webServer` para arrancar server+client en CI → soft-fail
- 0 tests en el server por ahora (Vitest pasa con `--passWithNoTests`)

## Bloqueos técnicos

Ninguno.

## PRs abiertas (pendientes de revisar por ti)

- 🟢 **[#1 — fix(payments): sincronizar Invoice↔Payment al cambiar status](https://github.com/Kmanuu/gainora-app/pull/1)** — 5 tests
- 🟢 **[#2 — feat(invoices): validar fechas de emisión y vencimiento (Verifactu)](https://github.com/Kmanuu/gainora-app/pull/2)** — 16 tests
- 🟢 **[#3 — feat(errors): errorHandler con mensajes humanos y Prisma errors traducidos](https://github.com/Kmanuu/gainora-app/pull/3)** — 11 tests
- 🟢 **[#4 — fix(lint): reducir errores ESLint del client de 18 a 6](https://github.com/Kmanuu/gainora-app/pull/4)** — Toggle + false positivos silenciados (Routine anterior)
- 🟡 **[#5 — refactor(contracts): extraer constantes visuales a contractConstants.ts](https://github.com/Kmanuu/gainora-app/pull/5)** *(abierta Routine 2026-05-20, continuación PR #4)*

## Routine 2026-05-20 (nocturna — Claude autónomo)

**Última Routine:** 2026-05-20
- 🎯 **Tarea**: deuda técnica ESLint — ContractsTab constantes exportadas (Fase 0)
- ✅ Descubierto y respetado PR #4 existente (18→6 errores, abierto en sesión anterior)
- ✅ Creado `contractConstants.ts` con 6 constantes visuales (TIER/BILLING/STATUS)
- ✅ Refactorizado: ContractsTab.tsx + ContractDetailPage.tsx + ContractEditModal.tsx
- 📉 ESLint tras PR#4 + PR#5: 19 → 0 errores en ContractsTab
- 🔗 **PR #5**: https://github.com/Kmanuu/gainora-app/pull/5

## Sesión 2026-05-20 12:13-12:35 (interactiva con Claude)

- 🎯 **Meta**: Fase 0 a fondo
- ✅ Bug factura↔cobro sincronizado (PR #1, 5 tests)
- ✅ Política y validación de fechas de factura (PR #2, 16 tests)
- ✅ ErrorHandler humano + Prisma errors traducidos (PR #3, 11 tests)
- ✅ Audit: numeración correlativa ya estaba blindada (marcado en BACKLOG)
- ✅ Audit: estados de factura ya estaban blindados (marcado en BACKLOG)
- 🧪 **Total tests añadidos: 32, todos verdes** (5 + 16 + 11)
- 🔗 3 PRs abiertas, todas con CI verde en jobs core
- 🤖 Routine `Nightly Auto-Coder` disparada manualmente (ver claude.ai/code/routines)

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
