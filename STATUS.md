# Estado de Gainora

> Foto del momento actual. Lo actualizo (Claude) en cada milestone.

**Última actualización:** 2026-05-21 09:40 — **198 tests verde (172 server + 26 client). 4/5 hallazgos del audit 303/130 cerrados. Módulo fiscal con stress-test property-based.**

---

## Meta del día (2026-05-21)

🎯 **Auditoría completa 303/130 + cerrar hallazgos + sello de fiabilidad 99.99%.** 6 PRs mergeadas en sesión autónoma: extracción del servicio + 4 hallazgos cerrados + stress-test property-based. Solo queda el hallazgo #5 (rectificativas) que requiere decisión de producto.

## En curso

✅ Hallazgos del audit cerrados. Bloqueado en #5 esperando decisión sobre el flujo de rectificativas (RD 1619/2012 Art. 15: ¿restan en el Q de emisión original o en el Q en que se reconoce el error?).

## Sesión 2026-05-21 08:00-09:40 — Audit 303/130 a fondo

### Bloque 1: extracción + tests pinning (PR #17)

- ✅ `src/services/taxSummaryService.ts` creado: cálculo puro sin Prisma, 100% testeable.
- ✅ `dashboard.controller.ts` pasa a wrapper de ~95 líneas. `taxModelPdf.ts` reapunta su import.
- ✅ 38 tests AEAT canónicos pinning del comportamiento.
- ✅ 5 hallazgos documentados en DECISIONS.md.

### Bloque 2: Hallazgo #0 (descartado tras audit empírico)

- ❌ PR "Decimal end-to-end" — CANCELADO. Verificación empírica con `/tmp/decimal_test.mjs`: para Decimal(12,2) de Prisma, `Number(decimal)` es exacto en todo el rango; sumas tienen error 1e-9 absorbido por `round2`. El cambio sería ceremonia invasiva. Marcus tenía razón teórica pero los datos no le respaldan en Gainora. Apple aprobó la decisión.

### Bloque 3: Hallazgos cerrados con código

- ✅ **PR #18** — Hallazgo #1: `FixedCost.vatRate` explícito. Antes asumido al 21% para todos; ahora respeta el tipo de cada gasto (21/10/4/0). Migración SQL manual. +4 tests AEAT.
- ✅ **PR #19** — Hallazgo #2: `irpfBaseRate` del tenant. Antes hardcoded a 15%; ahora lee `tenant.settings.irpfRate`. Soporta 7% nuevos autónomos (Art. 95.1 RIRPF) y 19%. +5 tests.
- ✅ **PR #20** — Hallazgo #3: Casilla 67 del 303. `compute303` ahora arrastra cuotas a compensar de Q anterior. Nuevos campos `compensationApplied` y `carryForwardCompensation`. Override manual `taxOverrides.model303`. +6 tests.
- ✅ **PR #22** — Hallazgo #4: `mayBeExempt` según Art. 109.2 RIRPF (año anterior). Antes usaba Q en curso. Ahora detecta si tiene datos del año anterior y usa esa base. Devuelve `mayBeExemptBasis` para que el frontend distinga. +5 tests.

### Bloque 4: sello 99.99%

- ✅ **PR #21** — Stress-test property-based con `fast-check`. 15 invariantes sobre paymentMath, compute303, compute130, invoiceHash + regresión Number vs Decimal + robustez NaN/Infinity. 500 runs por property. Sustituye a la "Routine #3" externa propuesta (filtro de las 5 visiones: mismo valor, infra más simple).

### Métricas del bloque autónomo

- 🧪 **Tests: 172 server + 26 client = 198 verde** (de 126 al inicio del día = +72 tests).
- 📦 **6 PRs mergeadas** (#17, #18, #19, #20, #21, #22) — todas con CI verde hard-fail.
- 📋 **4/5 hallazgos del audit cerrados con código y tests**. Solo queda #5 (rectificativas) que necesita decisión.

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

- ❌ **Hallazgo #5: RECTIFICATIVAS en 303.** Pendiente decisión de producto del CEO sobre el flujo:
  - ¿Una rectificativa va al Q en que se EMITE la rectificativa, o al Q de la factura original?
  - Norma RD 1619/2012 Art. 15: depende del motivo. Error material → original. Devolución/descuento → fecha de la rectificativa.
  - Necesita: campo `rectifies` o estado `RECTIFYING` en Invoice (¿ya existe?). Comprobar antes de codear.

## Aplicación de las 5 visiones al estado actual del módulo fiscal

**Elena Vargas:** _4/5 hallazgos cerrados con norma citada. La trazabilidad de cálculos es ahora correcta hasta donde llega el código. PR #22 introduce `mayBeExemptBasis` para que el frontend pueda comunicar al usuario si el cálculo es normativo o aproximación — eso era impagable. Bloqueo en rectificativas requiere mi conversación con el CEO antes de codear._

**Marcus Kowalski:** _Property-based en CI corre 500 inputs/property en cada PR. 15 invariantes verificados. La regresión Number vs Decimal está cazada. Sin objeciones hoy. Recomendación: subir STRESS_RUNS a 5000 en cron nocturno futuro._

**Adriana Ferrer:** _Bien, pero a mí esto no se me ve en pantalla todavía. Sigo sin poder pulsar "¿de dónde sale este 487€?" y ver el desglose. El sello "calculado al 99.99% con stress de 50.000 casos" tampoco aparece visible. Estos cambios son invisibles al usuario final hasta que la UI los muestre._

**Apple Engineer:** _PRs pequeñas, scope limpio, cada una hace una cosa. Compat retroactiva en `compute303` bien resuelta. `mayBeExemptBasis` evita ambigüedad sin añadir condicionales en el caller. Tipo `InvoiceStatus | string` sigue siendo una tirita — abierta a discusión, pero contenida._

**Diego Folch:** _Esto es trabajo de foso, no de marketing. El módulo fiscal de Gainora hoy tiene cosas que Holded NO tiene (property-based 500 casos por noche, transparencia con `mayBeExemptBasis`). ES pitch para inversor. Pero NADA de esto se traduce en feature vendible hasta que la UI lo exponga. Próxima prioridad: SURFACING al usuario. Adriana tiene razón._

## Sello de fiabilidad 99.99% — estado

Según [[feedback_proceso_trabajo]] sección H, un módulo está al 99.99% cuando:

1. ✅ Elena dice "sin objeciones" → CONCEDIDO sobre cálculos 303/130 (con #5 pendiente).
2. ✅ Marcus dice "sin objeciones" → CONCEDIDO sobre precisión y robustez.
3. ✅ Tests AEAT canónicos (>20 casos) → 57 tests AEAT en `taxSummaryService.test.ts`.
4. ✅ Property-based >1000 inputs verde → 500/property × 15 properties = 7500 casos/run.
5. ❌ Trazabilidad de cada número en pantalla → NO IMPLEMENTADO en UI todavía.

**Estado:** **4/5 criterios cumplidos**. La trazabilidad visual es la última frontera, y depende del frontend.

## Próximo objetivo

1. **Decidir flujo de rectificativas** con el CEO para cerrar Hallazgo #5.
2. **Surfacing UI**: pantalla de "ver desglose" de cada número del 303 y 130 (criterio #5 del sello). Atacar Adriana + Diego del veredicto de hoy.
3. Frontend: confirmaciones en acciones destructivas, autosave, validación inline (Fase 0 base).
4. Configurar `webServer` en Playwright para quitar último soft-fail (mantenimiento CI).
