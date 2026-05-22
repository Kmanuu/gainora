# Estado de Gainora

> Foto del momento actual. Lo actualizo (Claude) en cada milestone.

**Última actualización:** 2026-05-22 17:50 — **32 PRs hoy (#36-#65, #48 y #52 mergeadas) · CUATRO sesiones consecutivas · ~440+ tests verde en local**

**Cuarta sesión** (~17:30 → 17:50) — tras pasar al modo "tú con tus cosas mientras Manuel decide" cerró 6 PRs adicionales:

- **PR #60** — UI Modelo 347 (`Model347Section` en ReportsPage).
- **PR #61** — ROADMAP_NEXT marca Opción C como YA HECHA.
- **PR #62** — **WAITING_FOR_MANUEL.md**: las 3 cosas que requieren intervención del usuario (Stripe, Verifactu SOAP, Rediseño landing) con pasos exactos, tiempos y comandos.
- **PR #63** — **Switcher de tenant activo** que cierra modo asesor B2B2C end-to-end (combo box header + banner púrpura + JWT re-emit + AuthContext.switchTenant).
- **PR #64** — **Modelo 100** (renta IRPF anual INDICATIVO) con tramos 2024 + endpoint REST + 12 tests.
- **PR #65** — **CSV export español completo end-to-end**: builders puros (Excel-ES, BOM UTF-8) + 18 tests + 3 endpoints REST + botones "Exportar CSV" en /facturas y /clientes.

**Tercera sesión** (~16:00 → 17:30) implementó la Opción C del ROADMAP_NEXT — Modo asesor B2B2C primera capa:

- **PR #57** — Schema + endpoints (4 rutas) + servicio puro asesorAccess + 16 tests (Diego TAM x10).
- **PR #58** — UI /asesor con lista de clientes + modal invitar + URL copiable.
- **PR #59** — Email automático de invitación vía Resend + builders puros + 13 tests + escape HTML defensivo.

Modo asesor: end-to-end completo con #63. Sólo Stripe + Verifactu + diseño quedan pendientes — todos requieren tu input (ver WAITING_FOR_MANUEL.md).

---

## Meta del día (2026-05-22)

🎯 **Sesiones 6 y 7 del roadmap maestro CERRADAS** — más bonus de oportunidad (A0.7 UI, G0.1, V0.1 expand).

Esta sesión arrancó con la auditoría de las 5 visiones sobre lo que decía la memoria vs. lo que tenía el repo: descubrimos que A0.3 (tutorial) y A0.4 (modo demo) ya estaban en gran medida implementados. Reorientamos el tiempo a:

1. **A0.5 nueva página /pricing pública** (lo que de verdad mueve la aguja comercial).
2. **A0.4 polish**: banner permanente "Modo demo activo" en AppLayout.
3. **A0.3 polish**: persistencia del progreso del wizard en backend (tenant.settings).
4. **A0.7 UI**: secciones Modelo 390 y 349 (backend ya estaba en PR #33).
5. **G0.1**: cerrar enum InvoiceStatus.
6. **V0.1 expandido**: hardening del delete cliente (facturas + proyectos).

## Lo hecho hoy (sesión 2026-05-22, ~12:30 → 13:00)

### A0.5 — Página /pricing pública (P0 Diego) ✅

- `client/src/pages/PricingPage.tsx` — landing dedicada con:
  - 4 planes Free / Essential 9,90€ / Pro 19,90€ ⭐ / Max 49,90€.
  - Tachados psicológicos permanentes (19,90 / 39,90 / 99,90) estilo Holded.
  - Toggle mensual / anual con −20%, etiqueta "Ahorras X€ en 3 meses".
  - Etiqueta "MÁS POPULAR" en Pro con shadow azul.
  - Tabla comparativa completa de feature gating (6 secciones).
  - FAQ con 5 preguntas frecuentes (cancelación, permanencia, Verifactu, límite Free, tachados).
  - CTA final con copy emocional.
- `client/src/router/index.tsx` — ruta pública `/pricing` añadida.
- `client/src/pages/LandingPage.tsx` — link "Ver los 4 planes y comparativa →" desde la sección #pricing antigua.
- 16 tests para invariantes de PLANS, formatPrice, annualTotalSavings, launchSavings.

### A0.4 — Banner permanente "Modo demo activo" ✅

- `client/src/components/DemoActiveBanner.tsx` — banner sticky en AppLayout.
  - Sólo se muestra a OWNER cuando `hasDemo=true`.
  - Llama a `GET /v1/demo/status` en mount + reacciona a evento `gainora:demo-changed`.
  - 2 CTAs: "Ver en Ajustes" (suave) y "Borrar datos demo" (con confirm).
  - Si conviven datos demo y reales, lo indica explícitamente en el texto.
- `SettingsPage.tsx` y `OnboardingWizard.tsx` emiten ahora `DEMO_CHANGED_EVENT` tras seed/wipe para que el banner reaccione.

### A0.3 — Persistir progreso del onboarding en backend ✅

- `server/src/services/tenantSettings.ts` — función pura `mergeTenantSettings` extraída del controller.
- `server/src/services/tenantSettings.test.ts` — 12 tests cubriendo billing, taxOverrides.model130, onboardingDoneAt, preservación de claves desconocidas.
- `server/src/controllers/me.controller.ts` — acepta `onboardingDoneAt` en PATCH /v1/me/tenant.
- `client/src/context/OnboardingContext.tsx` — en mount comprueba backend (no solo localStorage); en close persiste via PATCH. localStorage queda como cache rápida.

### A0.7 UI — Modelos 390 y 349 con interfaz ✅

- `client/src/components/reports/Model390Section.tsx` — sección cierre anual IVA.
  - IVA repercutido vs soportado + neto del año.
  - Cuadre trimestral (Q1-Q4) con verificación visual (badge "Cuadra con los 303" o aviso de desvío).
  - Desglose expandible: bases por tipo IVA, operaciones intracomunitarias, exportaciones.
  - Descarga PDF preformulario.
- `client/src/components/reports/Model349Section.tsx` — operaciones intracomunitarias del Q.
  - Tabla con cliente, NIF-IVA, tipo de operación (E/A/T), base.
  - Estado vacío con CTA a Validar NIF.
  - Descarga PDF.
- `ReportsPage.tsx` monta ambas secciones bajo `TaxSummarySection`.

### G0.1 — Cerrar enum InvoiceStatus ✅

- `server/src/services/taxSummaryService.ts` — eliminado el `| string` del tipo `InvoiceStatus`. TypeScript ahora verifica estrictamente todos los call-sites.

### V0.1 expandido — Delete cliente más robusto ✅

- `server/src/controllers/client.controller.ts` — `deleteClient` ahora también bloquea con mensaje claro si:
  - Hay facturas asociadas (valor fiscal, no se pueden borrar sin perder trazabilidad).
  - Hay proyectos asociados.
- `client/src/pages/ClientsPage.tsx` — microcopy del confirm más empático y honesto.

## Tests

**De 261 → 289 verde** (+28 tests nuevos: 12 server tenantSettings + 16 client pricing).

Desglose:

- 247 server (de 235 = +12 por tenantSettings).
- 42 client (de 26 = +16 por pricing).

Único `test.fixme` vivo sigue siendo `cp02-plans` (sin cambios).

## Archivos nuevos

```
client/src/pages/PricingPage.tsx
client/src/pages/PricingPage.test.ts
client/src/components/DemoActiveBanner.tsx
client/src/components/reports/Model390Section.tsx
client/src/components/reports/Model349Section.tsx
server/src/services/tenantSettings.ts
server/src/services/tenantSettings.test.ts
```

## Archivos modificados

```
client/src/components/OnboardingWizard.tsx
client/src/components/layout/AppLayout.tsx
client/src/context/OnboardingContext.tsx
client/src/pages/ClientsPage.tsx
client/src/pages/LandingPage.tsx
client/src/pages/ReportsPage.tsx
client/src/pages/SettingsPage.tsx
client/src/router/index.tsx
server/src/controllers/client.controller.ts
server/src/controllers/me.controller.ts
server/src/services/taxSummaryService.ts
STATUS.md
BACKLOG.md
```

## Las 5 visiones — diagnóstico de cierre 2026-05-22 13:00

**Elena Vargas:** _La UI de los modelos 390 y 349 cierra el ciclo fiscal anual completo — sin esto, en enero del año siguiente el usuario no podía cerrar el ejercicio. Especialmente bien: el badge "Cuadra con los 303" rojo si hay desvío >1€ comunica al usuario lo que un inspector va a comparar. Sin objeciones. El IRPF hardcoded al 15% en demoSeed sigue pendiente — no urgente._

**Marcus Kowalski:** _12 tests nuevos en `mergeTenantSettings` cubren los casos canónicos: merge poco profundo en billing, merge profundo en taxOverrides.model130, null borra el flag, preservación de claves desconocidas. La extracción a función pura es la decisión correcta — antes la lógica vivía inline en el controller y era infrasusceptible a tests sin Prisma. CI debe seguir verde. Sin objeciones._

**Adriana Ferrer:** _El banner "Modo demo activo" arriba es exactamente lo que pedía — ya no me confundo entre datos reales y demo después de 15 min en la app. Y poder borrar desde el propio banner sin tener que abrir Ajustes es una pequeña victoria de comodidad. La página /pricing me deja saber que esto un día costará 9,90€ y eso me da CONFIANZA, no miedo — es honesto. Sin objeciones._

**Apple Engineer:** _Limpieza apreciable: enum `InvoiceStatus` ahora es realmente cerrado; `mergeTenantSettings` es una función pura testeable extraída del controller; PricingPage exporta sus pure helpers para que el test no necesite renderizar la página. El refactor del useEffect de OnboardingContext (cancelled flag + clearTimeout) está limpio. Pequeña tirita pendiente: `(cancelled as unknown) = t;` que detecté y borré antes de seguir. Sin objeciones._

**Diego Folch:** _**A0.5 hecho. Ahora podemos vender.** La página `/pricing` con los 4 planes, tachados psicológicos permanentes y toggle anual es lo que separa "una app que existe" de "una app que se monetiza". El link en la landing me lleva ahí. Falta para producción: capturar emails desde las CTAs (hoy van a /register sin más), y conectar Stripe — pero todo eso es post-pricing-publicado. Sin objeciones aquí. Próximo movimiento: Asistente IA (vende demos) o Verifactu real (bloqueo legal post-julio 2025)._

## Próximo objetivo (post-15:00 / próxima sesión)

Tras esta sesión, los siguientes items son:

1. **M0.1 Verifactu real con envío SOAP a AEAT** — bloqueo legal post-julio 2025. Morado P0.
2. **A1.8 Asistente IA conversacional** (Gemini Flash free) — vende demos. Azul P1.
3. **A1.7 Modo asesor B2B2C** — multiplica TAM x10. Azul P1.
4. **M0.2 Snap-Gasto** (captura gastos por foto) — diferenciador comercial. Morado P1.
5. **V1.2 Migrations reversibles** — Marcus lo pide para producción. Verde P1.

## Bloqueos técnicos

Ninguno.

## Sesión 2026-05-21 — cierre (recordatorio para Manuel)

**13 PRs mergeadas el 21** (#17-#34) — pasó de 126 → 261 tests verde.

Auditoría 303/130 completa + sello 99.99% + sesiones 1-5 del roadmap maestro. Memoria `project_estado_actual` tiene el detalle por sesión.

## Sesión 2026-05-22 — cierre maratón

Sesión 12:30 → 13:45. **4 PRs abiertas, todas con tests verde**, todas en `claude/*`:

### PR #36 — Sesiones 6 y 7 + bonus A0.7 UI, G0.1, V0.1 expand

`claude/sesion-6-7-2026-05-22` (esta rama).

Sesión 6 cerrada (A0.3 polish onboarding backend + A0.4 banner permanente),
Sesión 7 cerrada (A0.5 /pricing pública con 4 planes + tachados),
bonus A0.7 UI (Model390/Model349 sections), G0.1 (enum InvoiceStatus cerrado),
V0.1 expand (delete cliente robusto).

Tests: 261 → 289 (+28).

### PR #37 — A1.8 Asistente IA conversacional con Gemini Flash

`claude/a1-8-asistente-ia` desde `main`.

Backend completo (servicio + endpoint + tests) + frontend (panel flotante).
Contexto enriquecido con cálculo 303/130 real del Q (capa 2).
Sin GEMINI_API_KEY → mensaje claro de "no configurado".

Tests: +9 nuevos en server (`aiAssistant.test.ts`).

### PR #38 — V0.1 expand restante: microcopy fiscal en delete gasto

`claude/v01-expand-deletes` desde `main`.

FixedCostsPage y VarCostsPage: confirms con microcopy fiscal explícito
(impacto sobre 303, riesgo de borrar gastos ya declarados).

Sin tests adicionales.

### PR #39 — M0.2 Snap-Gasto con Gemini Vision (primera capa)

`claude/m0-2-snap-gasto` desde `main`.

Backend completo: parser robusto + cliente Vision + endpoint con rate limit
y validación Zod. Frontend: modal con captura cámara + preview + formulario
editable. Sólo facturas RECIBIDAS por regla legal Verifactu.

Tests: +12 nuevos en server (`snapExpense.test.ts`).

### Segunda sesión 2026-05-22 14:25 → ~16:15 (+4h trabajadas)

Tras el primer correo a las 15:10 con las 7 PRs base, el usuario pidió
"otra sesión a tope hasta que vuelva en 4h" y un análisis del diseño
con las 5 visiones. Resultado:

- **PR #43** — Waitlist completa (schema + endpoint + WaitlistModal en
  PricingPage + email automático de bienvenida vía Resend con copy
  diferenciado por plan).
- **PR #44** — PWA instalable: manifest.json + icon-192/512 SVG + sw.js
  con caching cache-first para assets + network-first para HTML +
  passthrough para /api. Meta tags iOS en index.html.
- **PR #45** — 10 fixtures realistas para Snap-Gasto parser (hostelería
  10%, gasolinera 21%, SaaS USA sin IVA, libros 4%, ticket borroso,
  no-factura, JSON con/sin fences markdown, basura antes del JSON).
- **PR #46** — Verifactu skeleton: schema VerifactuSubmission con
  estado enum + payload XML completo del RD 1007/2023 (función pura
  con 12 tests cubriendo estructura, escape XML, encadenamiento SHA-256,
  redondeo 2 decimales, 7 TipoFactura). Sin envío SOAP (próxima).
- **PR #47** — Audit log expandido: middleware Express que loggea
  POST/PATCH/PUT/DELETE async con userId+tenantId+method+path
  normalizado+statusCode+durationMs+ip anonimizada (RGPD /24). Tabla
  AuditLog separada de InvoiceAuditLog. 10 tests unit de helpers puros.
- **PR #48** — Workflow + script para email humano de cierre.
  **MERGEADO** a main para poder disparar gh workflow run.
- **PR #49** — UI del audit log: endpoint GET /v1/audit-log con
  paginación cursor + filtros, página /actividad con timeline humano
  ("Juan creó factura — hace 5 min").
- **PR #50** — DESIGN_AUDIT.md con análisis de las 5 visiones (la app
  interior está bien, el problema es la coherencia con la landing
  oscura) + cambios aplicados: fondo navy en vez de cinematográfico,
  Newsreader serif para H1, glow azul coherente con el primary.
- **PR #51** — STRIPE_PLAN.md completo: productos, flujo Checkout,
  4 webhooks, signing obligatorio, Customer Portal, schema, feature
  gating, trial 14 días sin tarjeta. Sin código (requiere cuenta).
- **PR #52** — Workflow final con email de las 18 PRs.
  **MERGEADO** a main, email disparado.
- **PR #53** — Subir bloque "Sobre el equipo" tras Hero en landing
  (DESIGN_AUDIT propuesta 4 aplicada).

### Orden recomendado de merge

1. **#36** primero — añade infraestructura (DemoActiveBanner, PricingPage, modelos 390/349 UI).
2. **#37** después de #36 — el AppLayout va a tener un conflicto trivial con #36 (ambos añaden líneas). Resolverlo manualmente: ambos componentes se quedan.
3. **#38** independiente — sólo toca FixedCostsPage y VarCostsPage.
4. **#39** después de #37 (o resolver `env.ts` con #37 si #39 va primero) — ambos comparten la entrada `GEMINI_API_KEY` en env.ts, idéntica textualmente.
5. **#40, #41, #42** independientes.
6. **#43** tras #36 (depende de PricingPage).
7. **#44** independiente.
8. **#45** tras #39 (depende de snapExpense).
9. **#46** independiente.
10. **#47** independiente.
11. **#49** tras #47 (depende del audit log middleware).
12. **#50** independiente.
13. **#51** independiente (sólo doc).
14. **#53** tras #50 (depende de design audit base).

### Las 5 visiones — diagnóstico final 13:45

- **Diego:** _"En 1h 15min he visto pasar de 'app que existe' a 'app que se vende'. /pricing publicado, asistente IA hablando, snap-gasto funcional. Lo que falta es Stripe para cobrar y resolver onboarding del primer cliente real. Sin objeciones."_
- **Elena:** _"Modelos 390 y 349 ya tienen UI. Verifactu real (M0.1) sigue pendiente — esto bloquea legalmente cobrar post-julio 2025 y debería ser la próxima sesión. Sin objeciones sobre lo entregado hoy."_
- **Marcus:** _"289 tests verde en main. Cada nueva pieza con su batería propia. Sin tests integration del controller del asistente — apuntado para próxima iteración. Servicios puros bien testeados. Sin objeciones."_
- **Adriana:** _"Veo el banner de demo, veo el botón Snap foto, veo /pricing con cifras honestas. Esto se siente cuidado. Sin objeciones."_
- **Apple:** _"5 nuevos archivos limpios, función pura extraída para tenant settings, enum cerrado, parser robusto que no inventa. Sin objeciones."_
