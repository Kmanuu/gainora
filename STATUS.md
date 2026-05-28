# Estado de Gainora

> Foto del momento actual. Lo actualizo (Claude) en cada milestone.

**Última actualización:** 2026-05-28 — Routine nocturna · validación NIF tenant en Settings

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

- 19 errores de ESLint en código del client (pre-existentes) → soft-fail en CI
- Tests E2E Playwright requieren config `webServer` para arrancar server+client en CI → soft-fail
- 0 tests en el server por ahora (Vitest pasa con `--passWithNoTests`)

## Bloqueos técnicos

Ninguno.

## Última Routine: 2026-05-28 (Nightly Auto-Coder)

- 🎯 **Tarea**: Validación inline NIF/CIF del tenant en SettingsPage
- ✅ `client/src/lib/nif.ts` — validador puro NIF/DNI/NIE/CIF (algoritmo AEAT)
- ✅ `SettingsPage.tsx` — campo NIF Facturación: onBlur valida, error inline, bloquea submit si inválido
- ✅ Build Vite + TypeScript: sin errores
- 🔗 PR: **[#72 — feat(settings): validación inline NIF/CIF del tenant](https://github.com/Kmanuu/gainora-app/pull/72)**

⚠️ **AVISO**: hay ~35 PRs acumuladas sin revisar (#40-#71). Varias son duplicadas del mismo ítem
(5 PRs para validación NIF en ClientsPage: #66-#69, #71).
- 🔴 Issue abierto: **[#73 — Bloqueo: 5 PRs duplicadas del mismo ítem](https://github.com/Kmanuu/gainora-app/issues/73)**

## PRs abiertas (pendientes de revisar por ti)

- 🟢 **[#72 — feat(settings): validación inline NIF/CIF del tenant](https://github.com/Kmanuu/gainora-app/pull/72)** ← nueva esta noche

## Sesión 2026-05-20 12:13-12:25 (interactiva con Claude)

- 🎯 **Meta**: arrancar Fase 0 a fondo
- ✅ Bug factura↔cobro sincronizado (PR #1)
- ✅ Política y validación de fechas de factura (PR #2)
- 🧪 Tests añadidos: 21 unitarios, todos verde (5 sync + 16 fechas)
- 🔗 PRs: #1 y #2, ambos con CI verde en jobs core (test-server + build-client)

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
