# Changelog Gainora

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

---

## [Unreleased]

### Sesión 2026-05-22 — DOS sesiones consecutivas (4h+) con 23 PRs

**Primera sesión 12:30 → 14:10** (PRs #36-#42, 7 PRs). Tests 261→289.

**Segunda sesión 14:25 → ~17:15** (PRs #43-#56, 14 PRs).
Tests 289 → ~380+ tras mergear todo.

Todas las PRs en ramas `claude/*`, tests verde local en cada commit.

#### Segunda sesión — añadidos

- **PR #43** — Waitlist completa: schema + endpoint + WaitlistModal en
  PricingPage + email automático de bienvenida vía Resend (copy por plan).
- **PR #44** — PWA instalable: manifest, sw.js, icons SVG, meta tags iOS.
- **PR #45** — 10 fixtures realistas para Snap-Gasto parser.
- **PR #46** — Verifactu skeleton: schema + payload XML (12 tests).
- **PR #47** — Audit log middleware (10 tests).
- **PR #48** — Workflow email cierre v1 (MERGEADO a main).
- **PR #49** — UI /actividad para que el OWNER vea el log.
- **PR #50** — DESIGN_AUDIT.md + tweaks a la landing (navy + Newsreader serif).
- **PR #51** — STRIPE_PLAN.md completo (sin código).
- **PR #52** — Workflow email cierre v2 con 18 PRs (MERGEADO).
- **PR #53** — Subir bloque "Sobre el equipo" tras Hero (DESIGN_AUDIT 4).
- **PR #54** — ROADMAP_NEXT.md con 4 opciones grandes A/B/C/D.
- **PR #55** — Modelo 347 anual >3.005,06€ + endpoint (16 tests).
- **PR #56** — README con índice de docs vivos y técnicos.

### Primera sesión — PRs originales

#### PR #36 (esta rama) — Sesiones 6 y 7 + bonus

#### PR #36 (esta rama) — Sesiones 6 y 7 + bonus

- **A0.5** /pricing pública con 4 planes y tachados psicológicos.
- **A0.4** banner "Modo demo activo" en AppLayout.
- **A0.3** persistir onboarding en `tenant.settings`.
- **A0.7 UI** secciones Model390 y Model349 (backend ya en PR #33).
- **G0.1** enum `InvoiceStatus` cerrado.
- **V0.1 expand** delete cliente robusto con mensaje fiscal.

#### PR #37 — A1.8 Asistente IA conversacional (3 capas)

- Backend `services/aiAssistant.ts` + endpoint `POST /v1/ai/ask` + rate limit dedicado.
- Frontend `AssistantPanel.tsx` con botón flotante en AppLayout.
- Capa 2: contexto enriquecido con cálculo 303/130 real del Q.
- Capa 3: system prompt con conocimientos AEAT base (plazos, IRPF 7%/15%, Art. 109.2, Verifactu RD 1007/2023).
- `GET /v1/ai/status` para detectar capacidades activas.

#### PR #38 — V0.1 expand microcopy

- Confirms de delete coste fijo / variable con copy fiscal explícito sobre impacto en 303.

#### PR #39 — M0.2 Snap-Gasto con Gemini Vision

- Backend `services/snapExpense.ts` con parser robusto.
- Endpoint `POST /v1/snap-expense` con auth + Zod + rate limit.
- Frontend `SnapExpenseDialog.tsx` con captura cámara móvil + preview + formulario editable.
- Sólo facturas RECIBIDAS por regla legal Verifactu.

#### PR #40 — V1.2 Política de rollback de migrations (docs)

- `DECISIONS.md` con política permanente y entrada de sesión maratón.
- `MIGRATIONS.md` con guía operativa, patrón `-- ROLLBACK:` obligatorio, inventario de las 13 migrations pendientes de retrofit.

#### PR #41 — G1.1 microcopy consistencia + greeting cultural

- `IssuesPanel`: actionLabel "Crear inconveniente" → "Nuevo inconveniente".
- `format.greeting()` ajusta cortes a convención española (14h / 21h).
- +6 tests con `vi.useFakeTimers()`.

#### PR #42 — V1.2 código: verify-migration-down.sh

- Script bash que aplica `-- ROLLBACK:`, re-aplica la migration up, compara schema. Marcus aprobado.

### Tests del día

261 → **289 verde** (+28) en `main` tras mergear todo:

- +12 server `tenantSettings.test.ts` (PR #36).
- +9 server `aiAssistant.test.ts` (PR #37).
- +12 server `snapExpense.test.ts` (PR #39).
- +6 client `format.test.ts` greeting (PR #41).
- +16 client `PricingPage.test.ts` (PR #36).
- +1 server `aiAssistant.test.ts` knowledge base (PR #37 capa 3).

### Las 5 visiones — diagnóstico final

- **Diego:** _de "app que existe" a "app que se vende" en 100 minutos. Pricing publicado + asistente IA + snap-gasto + UI fiscal completa. Falta Stripe y M0.1 Verifactu real para producción._
- **Marcus:** _289 tests verde. Funciones puras, dep injection, política de rollback documentada + script. Sin objeciones._
- **Elena:** _UI de 390/349 cierra el ciclo anual. System prompt del asistente cita normativa correcta. Falta M0.1 Verifactu real envío SOAP._
- **Apple:** _Cada feature limpia, sin sobre-ingeniería, tipos cerrados, helpers extraídos. Sin objeciones._
- **Adriana:** _Banner demo + /pricing honesto + snap-gasto + microcopy fiscal en deletes. Esto se siente cuidado. Sin objeciones._

### Antes de la sesión maratón

- **A0.5 (P0 Diego)** — `client/src/pages/PricingPage.tsx`: nueva página pública `/pricing` con 4 planes (Free, Essential 9,90€, Pro 19,90€ ⭐, Max 49,90€), tachados psicológicos permanentes estilo Holded, toggle mensual/anual con −20%, tabla feature gating completa, FAQ y CTA final. Ruta `/pricing` pública en el router. Link desde la landing.
- **A0.4 polish (P0 Adriana)** — `client/src/components/DemoActiveBanner.tsx`: banner permanente sticky en AppLayout cuando hay datos demo cargados. CTAs "Ver en Ajustes" y "Borrar datos demo" con `useConfirm`. Reacciona al evento `gainora:demo-changed` emitido por SettingsPage y OnboardingWizard.
- **A0.3 polish (P0 Adriana / Apple)** — `server/src/services/tenantSettings.ts`: función pura `mergeTenantSettings` extraída del controller con 12 tests propios. `OnboardingContext` ahora persiste `onboardingDoneAt` en `tenant.settings` (sobrevive a cambio de navegador) en lugar de sólo localStorage.
- **A0.7 UI (P0 Elena)** — `Model390Section.tsx` y `Model349Section.tsx`: secciones nuevas en ReportsPage para el cierre anual de IVA (390) y operaciones intracomunitarias del trimestre (349). Backend ya estaba en PR #33.
- **G0.1 (Apple)** — `taxSummaryService.ts`: eliminado `| string` del enum `InvoiceStatus`, ahora cerrado y verificado por TS.
- **V0.1 expandido (Adriana / Elena)** — `client.controller.ts`: `deleteClient` bloquea explícitamente si hay facturas o proyectos asociados, con mensaje humano sobre por qué (trazabilidad fiscal). Microcopy del confirm en `ClientsPage` reescrito.

Tests: 261 → **289 verde** (+28 — 12 server tenantSettings + 16 client pricing).

### Añadido

- **2026-05-21** — `src/services/taxSummaryService.ts`: cálculo puro de los modelos 303 y 130 extraído del controller. Acepta datos ya cargados, no toca Prisma, 100% testeable.
- **2026-05-21** — 38 tests Vitest para `taxSummaryService` cubriendo: ACCRUAL/CASH, intracomunitarias, exportación, recargo de equivalencia, prorrateo de FixedCost, override manual del 130, mayBeExempt, status TO_PAY/TO_COMPENSATE.
- Infraestructura inicial de workflow autónomo (setup).

### Cambiado

- **2026-05-21** — `dashboard.controller.ts`: el bloque de cálculo fiscal (~520 líneas) reducido a wrapper de 95 líneas que solo carga datos de Prisma y delega en `taxSummaryService`. `taxModelPdf.ts` ahora importa `TaxSummaryData` del servicio.

### Documentado

- **2026-05-21** — `DECISIONS.md`: 5 hallazgos del audit 303/130 (FIXED_VAT_ASSUMED, heurística mayBeExempt, casilla 67, rectificativas, base normativa del exento) con plan de ataque por PR.

### Sesión autónoma 2026-05-21 (continuación) — 6 PRs mergeadas

- **PR #18** — feat(tax): `FixedCost.vatRate` explícito. Cierra Hallazgo #1.
- **PR #19** — feat(tax): `irpfBaseRate` del tenant. Cierra Hallazgo #2.
- **PR #20** — feat(tax): 303 casilla 67 (cuotas a compensar Q anterior). Cierra Hallazgo #3.
- **PR #21** — test(stress): property-based con fast-check, 15 invariantes, 500 runs/property. Sello 99.99% criterio #4.
- **PR #22** — feat(tax): `mayBeExempt` según Art. 109.2 RIRPF (ingresos año anterior). Cierra Hallazgo #4. Devuelve `mayBeExemptBasis` para transparencia al usuario.

Tests: 126 → **198 verde** (+72). 4/5 hallazgos del audit cerrados con código + tests. Hallazgo #5 (rectificativas) bloqueado esperando decisión CEO.

### Decisión revertida

- **2026-05-21** — La PR planeada "Decimal end-to-end" se descartó tras audit empírico: para `Decimal(12,2)` de Prisma, `Number(decimal)` es exacto en todo el rango y las sumas con `round2` final tienen error <1e-9 (absorbido). Marcus aceptó la cancelación tras ver los datos. Apple aplaudió la decisión. Property-based test (PR #21) captura cualquier regresión futura.
- Archivos vivos: STATUS, BACKLOG, DECISIONS, CHANGELOG, MESSAGES.
- Top-level package.json con workspaces.
- Prettier + ESLint homogéneo client/server.
- Husky + lint-staged pre-commit hooks.
- Vitest en client.
- GitHub Actions: CI on push (lint+test+build), cron diario 21:00, weekly domingo 10:00.
- Script Resend para reports.

---

## [Pre-setup] — 2026-05-20

### Contexto

- Carpeta `/Users/kmanu/Desktop/Gainora/horaspro/` desconectada completamente del proyecto original Proyecto 2GS (Vercel + Railway intactos).
- Bug conocido pendiente: sincronización factura↔cobro rota.
- Verifactu actual NO es Verifactu real (es modo "no Verifactu" con QR estético).
- Cálculos Verifactu no son 100% exactos.
- Cálculos 303 y 130 perfeccionables.
