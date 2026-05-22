# Backlog Gainora

> Lista priorizada viva, sincronizada con la **fuente única de verdad** `project_roadmap_master`.
> Actualizado: 2026-05-22 17:20.

**Filosofía**: ver [DECISIONS.md](./DECISIONS.md) y la memoria `feedback_filosofia`.
**Principio 0:** perfeccionar lo simple antes que añadir lo ambicioso.

---

## Notación (igual que el roadmap maestro)

- Color = complejidad: 🩶 GRIS / 🟢 VERDE / 🔵 AZUL / 🟣 MORADO / 🟡 DORADO
- Prioridad: **P0** (bloquea venta) → **P1** (necesario beta 5 jun) → **P2** (primeros 50 pagos) → **P3** (primeros 500) → **P4** (visión 1 año)

---

## ✅ COMPLETADO — Sello 99.99% módulo fiscal (2026-05-21)

PRs #17–#26 cerraron auditoría 303/130 y consiguieron los 5 criterios del sello.

---

## ✅ COMPLETADO — Sesiones 1-5 del roadmap (2026-05-21)

- ✅ **V1.8** — Calendario fiscal con avisos automáticos (PR #28).
- ✅ **V0.1** — Confirmaciones acción destructiva: motivo rectificativa (PR #28). Extendido el 2026-05-22 a delete cliente.
- ✅ **V0.2** — Autosave borradores (PR #29).
- ✅ **V0.3** — Defaults inteligentes en formularios (PR #29).
- ✅ **A0.2** — Idempotency keys (PR #30).
- ✅ **A0.1** — Multi-tenant isolation tests (PR #31).
- ✅ **V0.5** — Healthcheck (PR #32).
- ✅ **V0.6** — Rate limiting (PR #32).
- ✅ **V1.1** — Backups DB script (PR #32).
- ✅ **V1.7** — Sentry observabilidad (PR #32).
- ✅ **A0.6** — Modelo 390 anual backend (PR #33).
- ✅ **A0.7** — Modelo 349 intracomunitario backend (PR #33).

---

## ✅ COMPLETADO — Sesión 6 (2026-05-22, branch claude/sesion-6-7-2026-05-22)

- ✅ **A0.3** — Tutorial guiado interactivo. Wizard ya estaba; añadido polish: persistencia de `onboardingDoneAt` en `tenant.settings` (no solo localStorage). El wizard ya no reaparece al cambiar de navegador.
- ✅ **A0.4** — Modo demo con datos ficticios borrables. Backend ya estaba; añadido banner permanente **"Modo demo activo"** en AppLayout con CTAs directos (`ver en Ajustes` y `borrar datos demo`).

---

## ✅ COMPLETADO — Sesión 7 (2026-05-22, mismo branch) — la pieza comercial

- ✅ **A0.5** — Página `/pricing` pública con 4 planes (Free / Essential 9,90€ / Pro 19,90€ ⭐ / Max 49,90€), tachados psicológicos permanentes, toggle mensual/anual −20%, etiqueta "MÁS POPULAR", tabla feature gating, FAQ y CTA. Diego: P0 cerrada.

---

## ✅ COMPLETADO — Bonus primera sesión (PRs #36-#42)

- ✅ **A0.7 UI** — Modelos 390 y 349 con interfaz (`Model390Section.tsx`, `Model349Section.tsx` en `ReportsPage`).
- ✅ **G0.1** — Cerrar enum `InvoiceStatus` (eliminado `| string`).
- ✅ **V0.1 expandido** — `deleteClient` bloquea con mensaje claro.
- ✅ **A1.8** — Asistente IA conversacional con Gemini Flash (PR #37, 3 capas).
- ✅ **V0.1 microcopy** — Confirms fiscales en delete coste fijo/variable (PR #38).
- ✅ **M0.2** — Snap-Gasto con Gemini Vision (PR #39, 12 tests).
- ✅ **V1.2 docs** — Política rollback migrations + script (PRs #40 y #42).
- ✅ **G1.1** — Microcopy "Nuevo X" + greeting cultural España (PR #41).

---

## ✅ COMPLETADO — Segunda sesión 2026-05-22 14:25 → 17:15 (PRs #43-#56)

- ✅ **Waitlist** — Schema + endpoint + WaitlistModal + email automático Resend (PR #43).
- ✅ **PWA** — manifest, sw.js, icons, meta tags iOS. Instalable en móvil (PR #44).
- ✅ **Snap-Gasto fixtures** — 10 tests realistas adicionales (PR #45).
- ✅ **M0.1 Verifactu skeleton** — schema + payload XML con 12 tests (PR #46). Falta envío SOAP.
- ✅ **V1.3 Audit log middleware** — registro async de writes (PR #47, 10 tests).
- ✅ **V1.3 UI Audit log** — página `/actividad` para OWNER (PR #49).
- ✅ **DESIGN_AUDIT** — auditoría 5 visiones + tweaks landing (PR #50).
- ✅ **DESIGN_AUDIT propuesta 4** — "Sobre el equipo" tras Hero (PR #53).
- ✅ **STRIPE_PLAN.md** — plan completo sin código (PR #51).
- ✅ **ROADMAP_NEXT.md** — 4 opciones grandes A/B/C/D (PR #54).
- ✅ **A1.5 Modelo 347** — backend + endpoint + 16 tests (PR #55).
- ✅ **README** — índice de docs (PR #56).
- ✅ **Workflows email** — dos cierres humanos enviados a Manuel (PRs #48 y #52 mergeadas).

---

## 🟢 PRÓXIMA SESIÓN (post 2026-05-22)

### Bloqueos legales / comerciales urgentes

- 🟣 **M0.1** — Verifactu REAL con envío SOAP a AEAT (RD 1007/2023). Bloqueo legal post-julio 2025. P0.
- 🔵 **A1.8** — Asistente IA conversacional (Gemini Flash free). Vende demos. P1.
- 🔵 **A1.7** — Modo asesor B2B2C. Multiplica TAM x10. P1.
- 🟣 **M0.2** — Snap-Gasto (captura gastos por foto con IA). Diferenciador comercial fuerte. P1.

### Polish y robustez pendientes

- 🟢 **V0.1 expandido restante** — confirmaciones también para delete gasto fijo/variable, anular contrato. Hoy 2026-05-22 quedaron polish del confirm — los confirmDialog ya existen pero microcopy genérico.
- 🟢 **V1.2** — Migrations reversibles (DOWN en todas).
- 🟢 **V1.3** — Audit log expandido con userId+diff.
- 🟢 **V1.4** — Encriptación at-rest NIF/IBAN con pgcrypto.
- 🩶 **G1.5** — Catalogar `Error 500` visibles al usuario y reemplazar.
- 🩶 **G1.1** — Texto del botón "Crear factura" → "Nueva factura" + revisar microcopy CTAs primarios.

### Pre-producción

- 🔵 **Stripe integration** para suscripciones reales (post-pricing publicado).
- 🔵 **Capturar email en `/pricing` CTAs** (waiting list) hasta que Stripe esté.
- 🟢 IRPF hardcoded a 15% en `demoSeed.ts:540` → leer del `tenant.settings.irpfRate` (Elena).

---

## 🏷️ Etiquetas

- `AUTO_SAFE` — apto para Routines nocturnas.
- `INTERACTIVE_ONLY` — solo en sesión interactiva.
- `🔴 needs-input` — bloqueado esperando decisión del CEO.
- `🔥 urgent` — prioridad máxima inmediata.

---

## Fuente única de verdad

Este BACKLOG es un espejo operativo del roadmap maestro. Si una idea no está en `project_roadmap_master`, no se hace. Si hay conflicto, gana el roadmap maestro.
