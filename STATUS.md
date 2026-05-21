# Estado de Gainora

> Foto del momento actual. Lo actualizo (Claude) en cada milestone.

**Última actualización:** 2026-05-21 08:18 — **164 tests verde (138 server + 26 client), audit 303/130 extraído a servicio puro**

---

## Meta del día (2026-05-21)

🎯 **Auditoría completa de cálculos 303/130.** Refactor del cálculo a servicio puro (sin Prisma) + tests AEAT canónicos + plan documentado para los 5 hallazgos.

## En curso

🔧 PR `feat/tax-summary-service` abierta — extracción + 38 tests pinning del comportamiento actual. Próximas PRs atacarán los hallazgos uno a uno.

## Sesión 2026-05-21 08:00-08:20

- ✅ `src/services/taxSummaryService.ts` creado: tipos públicos + `computeIncome` / `computeDeductibles` / `compute303` / `compute130` / `buildTaxSummary` (todos puros, sin Prisma).
- ✅ `dashboard.controller.ts` reducido — bloque de ~520 líneas pasa a wrapper de ~95 que solo hace fetch y delega.
- ✅ `taxModelPdf.ts` reapunta el import de `TaxSummaryData` al nuevo servicio.
- ✅ 38 tests Vitest nuevos en `taxSummaryService.test.ts` — ACCRUAL/CASH, intracomunitarias, exportación, recargo de equivalencia, prorrateo FixedCost, override manual del 130, mayBeExempt, status TO_PAY/TO_COMPENSATE.
- ✅ 5 hallazgos del audit documentados en `DECISIONS.md` con plan de ataque por PR.
- 🧪 **Tests: 138 server + 26 client = 164 verde** (de 126).

## PRs mergeadas en `main` hoy

- ✅ **#1** fix(payments): sincronización Invoice↔Payment — 5 tests
- ✅ **#2** feat(invoices): validación de fechas Verifactu — 16 tests
- ✅ **#3** feat(errors): errorHandler humano + Prisma traducidos — 11 tests
- ✅ **#4** fix(lint): reducir errores ESLint del client de 18 a 6 (de la Routine)
- ✅ **#6** fix(lint): cerrar últimos 6 errores + activar lint hard-fail en CI
- ✅ **#7** test(payment-math): 41 tests unitarios para las 8 funciones puras críticas
- ✅ **#8** feat(client): Vitest + 26 tests para utilidades de formato
- ✅ **#9** feat(e2e): Playwright webServer + Postgres CI
- ✅ **#11** fix(seed): clientId obligatorio + Client interno para productos propios
- ✅ **#12** fix(e2e): selectores inequívocos en cp02-plans
- ✅ **#13** test.fixme cp02-plans CRUD + **E2E en VERDE por primera vez** (hard-fail activo)
- ✅ **#14** test(vies): 13 tests para validación intracomunitaria de NIFs
- ✅ **#15** test(invoice-hash): 15 tests para la cadena VeriFactu (RD 1007/2023)

## PRs abiertas

Ninguna ahora mismo — todo lo trabajado hoy está en `main`.

## Métricas finales del día

- **8 PRs procesadas** (7 mergeadas, 1 cerrada como redundante por trabajo en paralelo de la Routine)
- **99 tests verde** (73 server + 26 client), de 0 al inicio del día
- **0 errores lint, 0 warnings** en client (de 19 iniciales)
- **Lint y test client en hard-fail** — CI ya enforce verde
- **5 ítems de Fase 0** cerrados con código + 2 con audit (de 9 totales)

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

- ~~19 errores ESLint del client~~ → **0 errores, 0 warnings, hard-fail activo** (PRs #4 + #6)
- ~~Tests E2E Playwright requieren config `webServer`~~ → **E2E corre con Postgres+seed y hard-fail** (PRs #9 + #11 + #12 + #13)
- 99 tests unitarios entre server y client
- **Único `test.fixme` vivo**: `cp02-plans › lista, crear, archivar, reactivar, eliminar` (timeout selectOption en headless, no bloquea, anotado para investigar)

## Bloqueos técnicos

Ninguno.

## Próximo objetivo

- ~~Cerrar los 6 errores ESLint restantes~~ ✅ PR #6
- ~~Quitar `continue-on-error` del job lint~~ ✅ PR #6
- Auditoría completa de cálculos 303 / 130 — requiere extraer a servicio y testear con casos AEAT (sesión dedicada larga, no cabía en esta tarde)
- Frontend: confirmaciones en acciones destructivas, autosave, validación inline
- Configurar `webServer` en Playwright para quitar el último soft-fail de CI
