# Backlog Gainora

> Lista priorizada viva, sincronizada con la **fuente única de verdad** `project_roadmap_master`.
> Actualizado: 2026-05-22.

**Filosofía**: ver [DECISIONS.md](./DECISIONS.md) y la memoria `feedback_filosofia`.
**Principio 0:** perfeccionar lo simple antes que añadir lo ambicioso.

---

## Notación (igual que el roadmap maestro)

- Color = complejidad: 🩶 GRIS / 🟢 VERDE / 🔵 AZUL / 🟣 MORADO / 🟡 DORADO
- Prioridad: **P0** (bloquea venta) → **P1** (necesario beta 5 jun) → **P2** (primeros 50 pagos) → **P3** (primeros 500) → **P4** (visión 1 año)

---

## ✅ COMPLETADO — Sello 99.99% módulo fiscal (2026-05-21)

PRs #17-#26 cerraron auditoría 303/130 y consiguieron los 5 criterios del sello.

---

## ✅ COMPLETADO — Sesión 1-5 del roadmap (2026-05-21)

- ✅ **V1.8** — Calendario fiscal con avisos automáticos (PR #28).
- ✅ **V0.1** — Confirmaciones acción destructiva: motivo rectificativa (PR #28). Pendiente extender a delete cliente/gasto/contrato.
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

## 🟢 SESIÓN 6 EN CURSO (2026-05-22)

### ✅ A0.3 — Tutorial guiado interactivo (mayormente hecho)

- ✅ Wizard 4 pasos estilo Apple en `OnboardingWizard.tsx`.
- ✅ Personas (solo / anchor / trying) con defaults razonados.
- ✅ Primer cliente+proyecto+contrato o demo seed.
- ✅ "Repetir tutorial" en Sidebar, FloatingHelpButton, HelpPage.
- 🟡 **PENDIENTE polish (esta sesión)**: persistir progreso en `tenant.settings.onboardingDoneAt`. Hoy es `localStorage`.

### ✅ A0.4 — Modo demo con datos ficticios borrables (mayormente hecho)

- ✅ Backend `seedDemo` + `wipeDemo` + `countDemoArtifacts`.
- ✅ Serie `DEMO` separada para facturas demo (no contamina numeración real).
- ✅ Permisos `tenant:demo` solo OWNER.
- ✅ Sección "Datos demo" en SettingsPage con confirms en castellano humano.
- ✅ `DemoBadge` en CobrosPage, FixedCostsPage, ProjectsPage, ClientsPage, InvoicesPage.
- 🟡 **PENDIENTE (esta sesión)**: banner permanente "Modo demo activo" en AppLayout cuando `hasDemo=true`, con CTA directa a wipe.

---

## 🔵 SESIÓN 7 EN CURSO (2026-05-22) — la pieza comercial

### 🟡 A0.5 — Página /pricing pública (P0 Diego) — EN CURSO

Landing dedicada `/pricing`:

- 4 planes: Free / Essential 9,90€ / Pro 19,90€ / Max 49,90€.
- Tachados psicológicos permanentes (19,90 / 39,90 / 99,90) estilo Holded.
- Toggle mensual/anual con -20% en anual.
- Etiqueta "MÁS POPULAR" en Pro.
- Tabla completa de feature gating según `project_pricing.md`.
- Mensajes "Ahorras X€" en absoluto al lado de cada precio.
- CTA por plan que va a /register con plan preseleccionado.
- Stripe NO en esta iteración; CTAs van a registro o formulario de espera.

Sin pricing publicado, Gainora no es vendible. Diego: "P0 absoluta".

---

## 🟢 PRÓXIMA SESIÓN (post 22-mayo)

### Lo más caliente — extraer de `project_roadmap_master`

- 🔵 **A0.7 UI** — Modelos 390 y 349 con interfaz (backend en PR #33).
- 🟣 **M0.1** — Verifactu REAL con envío SOAP a AEAT (RD 1007/2023). Bloqueo legal post-julio 2025.
- 🔵 **A1.8** — Asistente IA conversacional (Gemini Flash free). Vende demos.
- 🔵 **A1.7** — Modo asesor B2B2C. Multiplica TAM x10.
- 🟣 **M0.2** — Snap-Gasto (captura gastos por foto con IA). Diferenciador comercial fuerte.

### Polish y robustez pendientes

- 🟢 **V0.1 expandido** — confirmaciones en delete cliente/gasto/contrato (no solo rectificativa).
- 🟢 **V1.2** — Migrations reversibles (DOWN en todas).
- 🟢 **V1.3** — Audit log expandido con userId+diff.
- 🟢 **V1.4** — Encriptación at-rest NIF/IBAN con pgcrypto.
- 🩶 **G0.1** — Quitar `| string` del enum `InvoiceStatus`.
- 🩶 **G1.5** — Catalogar `Error 500` visibles al usuario y reemplazar.

---

## 🏷️ Etiquetas

- `AUTO_SAFE` — apto para Routines nocturnas.
- `INTERACTIVE_ONLY` — solo en sesión interactiva.
- `🔴 needs-input` — bloqueado esperando decisión del CEO.
- `🔥 urgent` — prioridad máxima inmediata.

---

## Fuente única de verdad

Este BACKLOG es un espejo operativo del roadmap maestro. Si una idea no está en `project_roadmap_master`, no se hace. Si hay conflicto, gana el roadmap maestro.
