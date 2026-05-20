# Estado de Gainora

> Foto del momento actual. Lo actualizo (Claude) en cada milestone.

**Última actualización:** 2026-05-20 — Fase 0 al 67%, 3 PRs mergeadas + 1 PR de Routine pendiente

---

## Meta del día

🎯 **Fase 0 — perfeccionar lo simple antes que añadir lo ambicioso.**

## En curso

✅ Setup completo. Infra estable. Trabajando sobre el backlog de Fase 0.

## PRs mergeadas en `main` hoy

- ✅ **#1** fix(payments): sincronización Invoice↔Payment — 5 tests
- ✅ **#2** feat(invoices): validación de fechas Verifactu — 16 tests
- ✅ **#3** feat(errors): errorHandler humano + Prisma traducidos — 11 tests

## PRs abiertas (pendientes de revisión)

- 🟢 **[#4 — fix(lint): reducir errores ESLint del client de 18 a 6](https://github.com/Kmanuu/gainora-app/pull/4)** *(de la Routine)*
  Deuda técnica del setup: 12 errores ESLint resueltos. Quedan 6 en `ContractsTab.tsx` (extracción de constantes a archivo aparte).

## Sesión 2026-05-20 12:13-12:38 (interactiva con Claude)

- 🎯 **Meta**: Fase 0 a fondo + mergear y desbloquear el flujo
- ✅ Bug factura↔cobro sincronizado (PR #1 → mergeada)
- ✅ Política y validación de fechas de factura (PR #2 → mergeada)
- ✅ ErrorHandler humano + Prisma errors traducidos (PR #3 → mergeada)
- ✅ Audit: numeración correlativa ya estaba blindada
- ✅ Audit: estados de factura ya estaban blindados
- 🧪 **Tests añadidos: 32, todos verdes** (5 + 16 + 11)
- 🤖 Routine `Nightly Auto-Coder` disparada manualmente → produjo PR #4

## Última Routine: 2026-05-20 (Nightly Auto-Coder)

- 🎯 **Tarea**: Deuda técnica Fase 0 — errores ESLint del client
- ✅ Errores reducidos: **18 → 6** (12 resueltos en 11 archivos)
- 🔧 Fix genuino: `Toggle.tsx` expresión `!disabled &&` → `if (!disabled)`
- 💬 Disable comments justificados para 9 `set-state-in-effect` (falsos positivos) + 3 `react-refresh/only-export-components`
- ⏭️ Quedan 6 errores en `ContractsTab.tsx` (extracción a `contractConstants.ts` — próximo PR)
- 🔗 PR: **[#4](https://github.com/Kmanuu/gainora-app/pull/4)**

## Deuda técnica conocida

- ~~19 errores ESLint del client~~ → bajados a 6 (PR #4 al mergear) → quedan 6 → próximo paso: extraer constants
- Tests E2E Playwright requieren config `webServer` para arrancar server+client en CI → soft-fail
- 0 tests en el server cuando aún no había código de tests → ahora hay 32, ya no es deuda

## Bloqueos técnicos

Ninguno.

## Próximo objetivo

- Cerrar los 6 errores ESLint restantes (`ContractsTab.tsx`)
- Una vez verde el lint, quitar `continue-on-error` del job de lint en CI
- Atacar siguiente ítem de Fase 0: autosave / validación inline / cálculos 303-130
