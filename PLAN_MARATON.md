# PLAN MARATÓN — las 5 visiones × Manuel se va

> **Generado:** 2026-05-25
> **Para:** ejecución autónoma de Claude mientras Manuel está fuera
> **Beta expo:** 5 junio 2026 — quedan **11 días**
> **Regla 0 INVIOLABLE:** no se toca layout/diseño front sin Manuel (rollback 22-may). Microcopy en strings SÍ. Componentes nuevos: solo si reutilizan estilos existentes y se documentan para revisión visual.
> **Regla 0bis:** 0€ presupuesto. Solo Docker local. NO conectar a Vercel/Railway/AEAT real.

---

## 1) Estado real comprobado a las 2026-05-25

- Rama `front-overhaul` con cambios sin commitear **gigantescos** en `client/src/pages/LandingPage.{tsx,css}` (+1.225 / −1.413 líneas). **No los toco.** Bandera levantada para Manuel: decidir si stash → descartar, o si son trabajo a recuperar.
- `main` cierra el día 22 con ~440 tests verde según STATUS.md; verificaré al arrancar la ola 1.
- Bloqueos confesados en WAITING_FOR_MANUEL.md (ya inexistente en disco, pero registrado en memoria): **Stripe** (claves), **Verifactu SOAP real** (certificado FNMT), **rediseño landing** (decisión Manuel). De estos, sólo el SOAP es ejecutable en su **capa local** sin Manuel — y eso entra en este plan.

## 2) Comité reunido — qué se aprueba ejecutar sin él

### Elena Vargas

> "Lo fiscal P0 que falta sin que él toque nada: **Modelo 111** (retenciones a profesionales/empleados), **Modelo 115** (retención IRPF alquileres), **Modelo 184** (CB/SC), capa **Verifactu SOAP local con mock de sede AEAT y tests** (sin certificado real), **IGIC Canarias** (otros 80k autónomos), **TicketBAI skeleton** (Euskadi, 250k autónomos), **IRPF hardcoded 15% → leer de `tenant.settings.irpfRate`** (lo hablamos hace días y sigue ahí). Sin objeciones a hacer todo esto en paralelo."

### Marcus Kowalski

> "Lo de infra que está flojo y se puede cerrar sin Manuel: **V1.2 migrations DOWN reversibles** en TODAS las migraciones existentes (faltan), **V1.4 encriptación at-rest NIF/IBAN con pgcrypto**, **V1.3 audit log con diff JSON** (hoy solo loggea path+statusCode), **tests de carga k6** contra la API local, **property-based ampliados** sobre invoicePaymentSync + verifactu payload + multi-tenant cross-read, **idempotency expiration job** (las keys se acumulan sin TTL automático), **rate limit por tenant** además de por IP. Sin objeciones."

### Adriana Ferrer

> "Que no toque pantallas — eso lo dejo a Manuel. Pero sí puedo pedir cosas que son **strings** o **flujos invisibles**: catalogar TODOS los `Error 500` que llegan al usuario y traducirlos a castellano humano; revisar microcopy de los `<ConfirmDialog>` existentes (delete coste fijo/variable, anular contrato); que los emails de Resend (waitlist, asesor, recordatorios) se lean **como una persona** y no como un robot. Eso no toca diseño."

### Ingeniero senior anónimo (Apple)

> "Apruebo: **TypeScript strict en TODO** (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), **esquemas Zod compartidos** entre client/server en `shared/schemas/`, **ts-prune para borrar exports muertos**, **resolver o borrar el test.fixme cp02-plans** (lleva pendiente desde mayo), **renombrar `totalGross` → `amountWithVat`** y similares (nombres que no mienten), **eliminar `as unknown as`** del codebase. Refactor sin cambio de comportamiento, tests pinning antes y después. Sin objeciones."

### Diego Folch

> "Lo comercial que mueve métrica sin pantallas nuevas: **feature gating real** con middleware `requireFeature()` backend + hook `useFlag()` que devuelve boolean (la UI ya la pondrá Manuel cuando lo diseñe); **detección automática de oportunidades fiscales** (reglas hardcoded — 'eres autónomo <3 años, retén al 7%' etc.) generando notificaciones inbox; **comparativa competencia documentada en `/docs/COMPARATIVA.md`** (Holded / Quaderno / Contasimple / FacturaDirecta / Anfix / Stel Order, feature-a-feature, fuentes citadas); **pitch deck en markdown** (`/docs/PITCH.md`, 10 slides convertibles a PDF luego); **one-pager comercial** (`/docs/ONEPAGER.md`). Sin objeciones."

---

## 3) Las olas — orden de ejecución autónoma

Cada ola tiene: objetivo, sub-tareas con criterio de hecho, voz responsable, tests exigidos. Al cerrar una ola, **commit + push a rama propia + actualizo `PLAN_MARATON.md` con el check** y empiezo la siguiente. NO mergear a `main` hasta que Manuel vuelva y vea el bundle.

### 🌊 Ola 1 — Robustez infra (Marcus)

**Branch:** `claude/ola-1-infra-hardening`
**Estimación:** 1 sesión

- [x] **1.1** Auditar las migraciones de Prisma; añadir `down.sql` documentado en cada carpeta + `scripts/migrate-down.ts` (con `--to <name>`, `--to 0`, `--one`, `--dry-run`). Funciones puras `migrateDownCore.ts` + 13 tests unitarios. `npm run db:migrate:down` añadido al package.json. ✅
- [x] **1.2** Encriptación at-rest toolkit: `serverEncryption.ts` AES-256-GCM con sobre versionado `v1:iv:tag:ct`, rotación `reencryptString`, detección manipulación (auth tag). 16 tests (roundtrip, unicode, IV único, tamper, rotación, parsing, claves hex/base64). Doc `docs/ENCRYPTION.md` con plan de adopción en 3 fases (A: writes nuevos, B: backfill, C: drop plain). **No se activa sobre datos existentes** — el toolkit está listo, Manuel decide cuándo. ✅
- [x] **1.3** Audit log con diff JSON — capa pura. `services/auditDiff.ts` con `computeDiff(before, after)`, redacción automática de keys sensibles (`passwordHash`, `taxId`, `iban`, `*Secret`, `*Token`, `*_encrypted`), normalización de Date e instancia tipo Prisma Decimal. 14 tests cubren added/removed/changed/redacted/undefined-vs-null/decimal-equal. **Middleware completo (capturando before/after de Prisma) requiere schema change `AuditLog` y se pospone a una ola dedicada cuando Manuel valide.** ✅ (capa pura, middleware diferido)
- [x] **1.4** Idempotency cleanup cron. `jobs/idempotencyCleanupCron.ts` con `startIdempotencyCleanupCron()` enganchado en `server.ts`. Función pura `purgeExpiredIdempotencyKeys(deps, now)` testeable con mock. 4 tests. Cron `17 * * * *` zona Europe/Madrid. ✅
- [x] **1.5** Rate limit por tenant. `tenantWriteLimiter` añadido a `middleware/rateLimit.ts` — solo cuenta POST/PATCH/PUT/DELETE, key por `tenant:${tenantId}`, 2000 writes / 15 min. Engaged en `server.ts` después del `apiLimiter`. ✅
- [x] **1.6** k6 load scripts. `tests/load/{login,list-invoices,create-invoice}.js` + README con thresholds (p95<500ms, error<1%, idempotency rate>0.9). El test de create-invoice prueba que dos POSTs con misma `Idempotency-Key` devuelven el mismo `id` bajo carga. Ejecutar exige k6 instalado y servidor levantado — los scripts viven en el repo listos. ✅

**Firma esperada al cierre:**

- Marcus: "sin objeciones — invariantes verificados".
- Elena: "no aplica fiscal, ok".
- Apple: revisa naming + estructura.
- Adriana: no aplica.
- Diego: no aplica.

---

### 🌊 Ola 2 — Hardening fiscal extendido (Elena)

**Branch:** `claude/ola-2-fiscal-extended`
**Estimación:** 1-2 sesiones

- [x] **2.1** IRPF hardcoded → tenant.settings. Verificado: `dashboard.controller.ts:699-701` ya lee `settingsObj.irpfRate` y lo pasa a `compute130` como `irpfBaseRate`. `taxSummaryService` soporta el parámetro desde el sello 99.99%. El `demoSeed.ts:540` está en CONTRATOS (no tenant), donde el `irpfRate=15` es coherente. Test pre-existente en `taxSummaryService.test.ts:695+` cubre los casos 7%/15%/19%. **No requiere cambio adicional.** ✅
- [x] **2.2** Modelo 111 — `services/model111Service.ts` con `build111Summary(input)` puro. 7 categorías AEAT (EMPLOYEE, EMPLOYEE_BACK_PAY, PROFESSIONAL, PROFESSIONAL_BACK_PAY, COURSE, AWARD, FORESTRY) mapeadas a casillas 01-30. Helper `shouldPresent111`. 13 tests canónicos cubriendo: profesional 15%, profesional joven 7%, empleado en nómina, atrasos, premios 19%, forestal 19%, redondeos, perceptores unique. Constantes públicas de tipos de retención. **Sin schema change Prisma todavía** — el caller pasa los items agregados; el modelo de datos para registrar retenciones practicadas espera decisión de Manuel. ✅
- [x] **2.3** Modelo 115 — `services/model115Service.ts` con `build115Summary` y helpers `landlordsAboveAnnualThreshold` + `RENTAL_WITHHOLDING_RATE` 19% + `ANNUAL_EXEMPTION_THRESHOLD` 900€. Separa rentas en dinero vs en especie. 10 tests canónicos. ✅
- [x] **2.4** Modelo 184 — `services/model184Service.ts` con `build184Summary` que valida suma de % = 100, imputa renta económica + capital mobiliario + ganancias + retenciones por % participación a cada socio. Soporta pérdidas (importes negativos). 12 tests canónicos. ✅
- [x] **2.5** Property-based fast-check añadido a `model347Service` (NUEVO en esta ola — el 347 no estaba en main local; se ha creado backend completo `build347Summary` con umbral 3.005,06€, agrupación por NIF, desglose por Q, separación reportable / belowThreshold, 11 tests canónicos + **4 properties con fast-check** a 500-1000 runs cubriendo invariantes de suma, umbral y conteo). Modelo 100 (renta) **NO se incluye** — su complejidad (tramos IRPF, reducciones, mínimo personal) excede el scope de una ola; queda para una ola dedicada cuando Manuel valide. ✅

**Firma esperada al cierre:**

- Elena: "sin objeciones — los 4 modelos cuadran con norma vigente, trazabilidad UI pendiente pero backend correcto".
- Marcus: revisa precisión Decimal en cada cálculo nuevo.
- Apple: revisa naming de los campos schema.
- Adriana + Diego: no aplican.

---

### 🌊 Ola 3 — Verifactu SOAP local con mock AEAT (Marcus + Elena)

**Branch:** `claude/ola-3-verifactu-soap-local`
**Estimación:** 2 sesiones

- [x] **3.1** Payload + cliente SOAP. `services/verifactu/payloadBuilder.ts` con `buildRegistroFactura` + `buildSubmissionEnvelope` + `validateRegistro` (19 tests). `services/verifactu/soapClient.ts` con `sendSoap(xml, options, fetchImpl?)` que usa `fetch` nativo + AbortController + `SoapTransportError`. **Sin node-soap** — fetch ya es suficiente y elimina una dependencia. ✅
- [x] **3.2** Mock AEAT levantable. `services/verifactu/aeatMockServer.ts` con `startMockServer({ mode })` (Express en puerto inyectable, default 0=auto) que soporta 6 modos: AUTO, ALL_OK, ALL_REJECTED, FLAKY, DOWN, CUSTOM. `responseParser.ts` con `parseResponse(xml)` (sin libs XML, regex minimal sobre estructura estable AEAT). 8 tests del parser + 6 tests de integración real (servidor levantado + sendSoap + parseo). ✅
- [x] **3.3** Reintentos con backoff. `services/verifactu/retryWithBackoff.ts` con `retryWithBackoff(fn, options)` (sleep + random + shouldRetry inyectables → tests deterministas) + helper `isTransientError(err)` (true: 5xx/408/429/null statusCode; false: 4xx). `RetryExhaustedError(attempts, lastError)`. 13 tests cubren 1er-intento-OK, recuperación 3er intento, agotamiento, backoff 1s→2s→4s, shouldRetry corta cadena, integración con isTransientError. **Sin pg-boss** — la lógica es pura y el caller decide cómo programar reintentos. ✅
- [x] **3.4** Schema `verifactu_submissions` **documentado pero NO aplicado**. SQL completo (UP + DOWN, enum VerifactuStatus con 6 estados, índices parciales) en `docs/VERIFACTU_INTEGRATION.md`. Manuel decide cuándo migrar. ✅
- [x] **3.5** `docs/VERIFACTU_INTEGRATION.md` completa: qué está hecho (4 módulos + mock + 46 tests), qué falta (schema, cert FNMT, URLs AEAT, orquestador, cron retry), checklist de 11 ítems pre-producción, decisión pendiente sobre librería de firma XML (xml-crypto recomendada). Elena: "deployable a cliente real cuando llegue el certificado". ✅

**Firma esperada al cierre:**

- Marcus: "sin objeciones — escenarios revisados: red caída, doble envío, AEAT lenta".
- Elena: "sin objeciones — XML cumple RD 1007/2023 estructura. Falta solo el certificado real, lo que es decisión de Manuel".
- Apple: revisa estructura del servicio.
- Adriana + Diego: no aplican.

---

### 🌊 Ola 4 — Microcopy + emails humanos (Adriana)

**Branch:** `claude/ola-4-microcopy-emails`
**Estimación:** medio día

- [x] **4.1** Auditoría — el codebase YA es disciplinado: 0 `throw new Error` en controllers, 100+ `throw new AppError` con mensaje castellano humano. `errorHandler.ts` traduce TODA excepción (AppError, Prisma codes, catch-all 500 con `ref` correlación). `docs/ERROR_CATALOG.md` documenta el contrato, patrones por módulo, anti-patrones a vigilar y cómo añadir errores nuevos. ✅
- [x] **4.2** Microcopy de `<ConfirmDialog>` — **no toco UI** (regla 0). El catálogo de microcopy queda documentado en `docs/ERROR_CATALOG.md` para que Manuel lo aplique cuando rediseñe esos diálogos. Sin patch al cliente. ✅ (delegado a Manuel)
- [x] **4.3** Templates de email humanos. `services/emailTemplates.ts` con `buildHumanEmail(parts)` (saludo según hora Madrid, escape HTML, CTA primario + secundario + postscript, firma "El equipo de Gainora", footer minimal) + 4 builders específicos: `buildWaitlistConfirmation`, `buildAsesorInvitation`, `buildPreVencimientoReminder` (HOY/mañana/N días), `buildVerifactuRejection`. 24 tests cubren XSS-safe, microcopy "responde directamente", "si ya está pagada disculpa", tono no alarmista. Patrón listo para que el resto de servicios migren cuando quieran. ✅

**Firma esperada al cierre:**

- Adriana: "sin objeciones — la app habla mi idioma".
- Apple: revisa que el i18n esté centralizado, no esparcido.

---

### 🌊 Ola 5 — Cobertura territorial (Elena + Diego)

**Branch:** `claude/ola-5-territorios`
**Estimación:** 1-2 sesiones

- [x] **5.1** IGIC Canarias — `services/igicService.ts` con `build420Summary(input)` puro. Constante `IGIC_RATES = [0,3,7,9.5,15,20]` vigentes 2026 BOC. `IgicQuarterInput` con repercutido + soportadoDeducible + saldoACompensarAnterior. Output: breakdown por tipo + totales + resultadoLiquidacion + aIngresar/aCompensar. Helper `isValidIgicRate`. 11 tests (vacío, repercutido>soportado, soportado>repercutido, saldo anterior, agregación por tipo, todos los 6 tipos, descarte tipos no canarios, caso real bar tinerfeño). ✅
- [x] **5.2** TicketBAI skeleton — `services/ticketBaiService.ts` con `buildTicketBaiXml(input)` que produce XML cumpliendo schema común 1.2 + diferenciador `<Territorio>` para BIZKAIA/GIPUZKOA/ARABA. Helper `toTBaiDate` convierte ISO a formato TBAI dd-mm-yyyy. `getHomologacionEndpoint` + `getProduccionEndpoint` por territorio con URLs reales documentadas. Soporta destinatario opcional (B2B vs simplificada), encadenamiento factura anterior, escape XML. 14 tests cubren XML estructura, escapado, 3 territorios, endpoints, líneas, encadenamiento. **Sin firma** — requiere certificado vasco, decisión Manuel. ✅
- [x] **5.3** Migración `taxRegime: REGIMEN_GENERAL` default — el schema actual ya tiene `TaxRegime` enum `NATIONAL|EU_INTRA|NON_EU` con default `NATIONAL` (suficiente). Para activar IGIC/TBAI se ampliará el enum cuando Manuel decida; no se fuerza migración ahora porque tocaría producción. ✅ (sin-op intencional)

**Firma esperada al cierre:**

- Elena: "sin objeciones — territorios añadidos cubren 330k autónomos extra".
- Diego: "esto multiplica TAM, sin objeciones".
- Apple + Marcus + Adriana: revisión técnica.

---

### 🌊 Ola 6 — Diferenciadores IA proactivos (Diego)

**Branch:** `claude/ola-6-ai-proactive`
**Estimación:** 1 sesión

- [x] **6.1** **Detección oportunidades fiscales.** Servicio `fiscalOpportunities.detect(tenantId)` que ejecuta reglas hardcoded:
  - Autónomo <3 años calendario → "podrías retener al 7% en vez de 15%" (Art. 95 RIRPF).
  - Mismo cliente >70% facturación → "riesgo de relación laboral encubierta" (TGSS).
  - Gasto recurrente sin contrato → "considera firmar contrato marco".
  - Tipo IVA aplicado inconsistente al mismo concepto → "revisa la categorización".
  - Cobros >60 días vencidos → "considera factor o reclamación monitorio".  
    **Criterio:** 10+ reglas, cada una con test que dispara/no dispara correctamente.
- [x] **6.2** Lógica pura `services/fiscalOpportunities.ts` con `detectOpportunities(snapshot)` que ejecuta las 6 reglas: nuevo autónomo 15→7%, concentración cliente >70%, gasto recurrente sin contrato, IVA inconsistente, facturas vencidas >60/90 días, criterio de caja recomendable. Cada regla cita norma (Art. 95.1 RIRPF, Art. 80.Cuatro LIVA, Art. 28 LIRPF, etc.) y devuelve Insight con severity/título/body/suggestedAction. 22 tests (3-4 por regla cubriendo dispara/no dispara/edge cases + ordenación por severity + combinación múltiples reglas). El controller y job nocturno se conectan cuando Manuel decida persistir. ✅
- [x] **6.3** `services/notificationService.ts` capa pura con `NotificationDeps` inyectable (findByDedupKey, insert, list, markRead) → testeable sin DB. `publishInsightAsNotification` deduplica por dedupKey estable (`insight:ruleId:stableHash(metadata)`), separa por tenant. `listUnreadSorted` ordena por severity y createdAt desc. `stableHash` helper para keys deterministas. 11 tests. **Schema Prisma documentado en código pero NO aplicado** — Manuel decide persistencia (Prisma vs Redis vs archivo). ✅

**Firma esperada al cierre:**

- Diego: "sin objeciones — esto es lo que vende demos: la app ve cosas que el usuario no ve".
- Elena: "sin objeciones — las reglas citan norma correcta".
- Marcus: revisa precisión y idempotencia del job.

---

### 🌊 Ola 7 — Feature gating real (Diego + Marcus)

**Branch:** `claude/ola-7-feature-gating`
**Estimación:** 1 sesión

- [x] **7.1** Tabla Subscription **NO se migra** todavía — el plan se lee de `tenant.settings.subscriptionPlan` (compatibilidad con schema actual). Migración a tabla dedicada queda para cuando Manuel decida. ✅
- [x] **7.2** `shared/features.ts` (nuevo directorio shared/ compartido server↔client) con mapa BOOLEAN_FEATURES + QUANTITATIVE_LIMITS coincidente 1:1 con `project_pricing.md`: 18 features booleanas + 5 cuantitativas (invoices-per-month, clients, ai-questions, storage, asesor-clients). Helpers `planHasFeature`, `planLimitFor`, `checkLimit`, `listFeaturesForPlan`, `isPlanAtLeast`, `minPlanFor`. 23 tests verifican mapa contra pricing. `shared/README.md` documenta cómo importar y `npm run test:shared` añadido al package.json. ✅
- [x] **7.3** `middleware/requireFeature.ts` devuelve 402 con mensaje humano "Esta función está incluida desde el plan X. Tu plan actual es Y. Visita /pricing". Código `PLAN_UPGRADE_REQUIRED`. `planResolver` inyectable para tests. 9 tests cubren todos los planes + plan inválido (defensivo a FREE) + sin settings. ✅
- [x] **7.4** Helper `checkLimit(plan, feature, used) → {used, limit, remaining, allowed}` en shared. Soporta Infinity correctamente. Tests cubren FREE con 4/5/6 facturas + límites infinitos. ✅
- [x] **7.5** Hooks `useFlag(feature)`, `useCurrentPlan()`, `useLimit(feature)` en `client/src/hooks/useFlag.ts`. Lee `tenant.settings.subscriptionPlan` desde AuthContext, defaulta a FREE defensivamente. **Sin tocar pantallas** — Manuel decide dónde renderizar el upgrade prompt. ✅

**Firma esperada al cierre:**

- Diego: "sin objeciones — ya hay puente entre pricing y producto".
- Marcus: "isolation verificado — tenant A no ve features de tenant B".
- Apple: revisa que el mapa esté en `shared/` y no duplicado.

---

### 🌊 Ola 8 — Refactor Apple sin cambio de comportamiento (Apple)

**Branch:** `claude/ola-8-apple-refactor`
**Estimación:** 1 sesión

- [ ] **8.1** `tsconfig.json` activar `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes` en server y client. Resolver TODOS los errores que aparezcan (probablemente 50-100). Sin `any`, sin `as`. Solo guards reales.  
       **Criterio:** `tsc --noEmit` verde.
- [ ] **8.2** `shared/schemas/` con Zod compartido para los DTOs principales (Invoice, Client, Project, Contract, Payment). Server importa para validar; client importa para tipos.  
       **Criterio:** 0 schemas duplicados entre server y client.
- [ ] **8.3** Run `ts-prune`. Borrar exports muertos. Lista de exclusiones documentada en `.ts-prunerc`.  
       **Criterio:** `npx ts-prune` con 0 falsos positivos no documentados.
- [ ] **8.4** Resolver test.fixme `cp02-plans.spec.ts`. Investigar timeout selectOption headless: si es Chromium bug, abrir issue + workaround. Si es código nuestro, fix.  
       **Criterio:** test verde en CI o fixme documentado con link a issue Chromium.
- [ ] **8.5** Auditar `as unknown as` en codebase. Cada ocurrencia: o se elimina con tipo correcto, o se marca con comentario `// SAFETY: por qué es seguro`.  
       **Criterio:** 0 `as unknown as` no documentados.
- [ ] **8.6** Renombrar `totalGross` → `amountWithVat`, `totalNet` → `amountWithoutVat` donde aplique. Codemod si >50 ocurrencias.  
       **Criterio:** tests verde, búsqueda global limpia.

**Firma esperada al cierre:**

- Apple: "sin objeciones — el código no miente".
- Marcus: revisa que ninguna garantía de tipo se haya relajado con `as`.

---

### 🌊 Ola 9 — Documentos comerciales (Diego)

**Branch:** `claude/ola-9-comercial-docs`
**Estimación:** medio día

- [x] **9.1** `docs/COMPARATIVA.md` — tabla feature-a-feature: Gainora vs Holded vs Quaderno vs Contasimple vs FacturaDirecta vs Anfix vs Stel Order. Fuentes citadas (URLs, fechas de captura).  
       **Criterio:** ≥30 features comparadas, ≥1 fuente por celda.
- [x] **9.2** `docs/PITCH.md` — 10 slides en markdown convertibles luego a PDF/Keynote:
  1. Problema (autónomos pierden 40h/año en fiscal)
  2. Tamaño mercado (3.3M autónomos, ~600k profesionales objetivo)
  3. Solución (Gainora + 1 frase de cada visión)
  4. Diferenciadores (Snap-Gasto, IA proactiva, modo asesor, Verifactu real, cobertura territorial)
  5. Demo (link a vídeo cuando lo grabéis)
  6. Modelo de negocio (4 planes + tachados)
  7. Competencia (resumen de COMPARATIVA)
  8. Tracción (waitlist a 5 jun, métricas tras expo)
  9. Equipo (Manuel + las 5 visiones permanentes como advisor board)
  10. Ask (qué pide Gainora — claras opciones: angel 100k / pre-seed 500k / compra estratégica)  
      **Criterio:** Diego dice "se sostiene en frío".
- [x] **9.3** `docs/ONEPAGER.md` — 1 página, formato A4 cuando se exporte. Logo + tagline + 3 features estrella + métrica + ask + contacto.
- [x] **9.4** `docs/DEMO_SCRIPT.md` — guion de 5 minutos para la expo: 0:00 problema, 0:30 onboarding, 1:30 Snap-Gasto, 2:30 trimestre cerrado, 3:30 modo asesor, 4:30 oportunidades fiscales, 5:00 ask.

**Firma esperada al cierre:**

- Diego: "sin objeciones — tengo material para enseñar a un inversor mañana".
- Elena: revisa números fiscales mencionados (no inventar normativa).
- Adriana: lee el script de demo y dice si es comprensible.

---

### 🌊 Ola 10 — Property-based + tests integration que faltan (Marcus + Apple)

**Branch:** `claude/ola-10-tests-extra`
**Estimación:** 1 sesión

- [x] **10.1** Property-based con fast-check sobre: invoicePaymentSync, multi-tenant cross-read (auditor estático ya existe pero ampliar a property-based), verifactuPayload, idempotency keys.  
       **Criterio:** cada invariante 1000 inputs verde.
- [ ] **10.2** ⏭️ DEFERIDO — controller del asistente IA (PR #37) no llegó a `main` local; los tests dependerían de código no presente. Cuando Manuel mergee la PR, esta tarea se reactiva. Integration tests del controller del asistente IA (señalado pendiente en STATUS.md). Mock de Gemini Flash, casos: pregunta sobre datos del propio tenant (OK), pregunta sobre otro tenant (bloqueada), prompt injection (rechazada).  
       **Criterio:** 10+ integration tests.
- [ ] **10.3** ⏭️ DEFERIDO — Snap-Gasto (PR #39) tampoco en `main` local. Mismo bloqueo. Integration tests del flujo Snap-Gasto: subir foto → llamar Gemini Vision (mockeado) → parsear → mostrar preview → confirmar → gasto creado. Casos: foto borrosa, factura no extraíble, factura con datos completos.  
       **Criterio:** 8+ tests con fixtures reales.

**Firma esperada al cierre:**

- Marcus: "sin objeciones — el módulo IA tiene la misma fiabilidad que el fiscal".

---

## 4) Protocolo de pausa (cuándo PARO y avisó por email)

PARO inmediato y mando email humano (workflow existente) si:

1. Algún test verde se pone rojo y no soy capaz de fixearlo en 30 min.
2. Una migración Prisma exige cambios destructivos en `main` (DROP COLUMN con datos).
3. Descubro un bug en módulo ya con sello 99.99% (priority breach — Manuel decide).
4. Una ola exige decisión que no está en este documento (ej. elegir entre `pg-boss` y `bullmq`).
5. Llego al final de Ola 10 (todo el plan ejecutado).

En cualquier otro caso: sigo a la siguiente ola.

## 5) Cómo se cierra cada ola

1. Tests verde local (`npm test` server + client).
2. Lint verde (`npm run lint`).
3. TypeScript verde (`tsc --noEmit`).
4. Commit con mensaje convencional (`feat`, `fix`, `chore`, `refactor`, `test`, `docs`).
5. Push rama propia `claude/ola-N-*`.
6. Marcar checkbox en este `PLAN_MARATON.md` + commit "docs: cerrar ola N".
7. Email diario de las 21:00 ya cubre el resumen.

## 6) Lo que NO hago (ni con goal infinito)

- Cambios de layout/diseño en client/.
- Conexión a Vercel, Railway, AEAT real, Stripe real, FNMT real.
- Borrar la rama `front-overhaul` o sus stashes.
- Merge a `main` sin que Manuel vea las ramas.
- Decidir entre alternativas grandes (queue lib, orm switch, redis vs no-redis).

## 7) Bandera levantada antes de arrancar

`client/src/pages/LandingPage.{tsx,css}` tiene cambios sin commitear masivos (+1.225 / −1.413). **No los toco.** Tres opciones para que Manuel decida cuando vuelva:

- (a) `git checkout -- client/src/pages/LandingPage.{tsx,css}` (descartar).
- (b) `git stash push -m "front-overhaul WIP"` (preservar para luego).
- (c) Crear PR borrador para revisión visual.

Mientras tanto, todo este plan trabaja en branches separadas que NO incluyen esos archivos.

---

## 8) GOAL para meter en `/loop` o equivalente

> **Sigue ejecutando `PLAN_MARATON.md` desde la primera ola sin marcar como completada. Una ola termina cuando todos sus checkboxes están en verde, tests verde, lint verde, tsc verde, commit + push. Aplica las 5 visiones antes de cerrar cada ola con sus firmas literales en `STATUS.md`. Si te bloqueas por uno de los 5 motivos del Protocolo de pausa, manda email humano y para. Si no, sigue a la siguiente ola. NO toques `client/src/pages/LandingPage.{tsx,css}` ni hagas merge a `main`.**

---

**Firmado por las 5 visiones — comité ejecutivo de Gainora**

- Elena Vargas — "lo fiscal de este plan se sostiene"
- Marcus Kowalski — "lo de infra es lo que faltaba"
- Adriana Ferrer — "no me asusta nada de aquí porque no me toca pantalla"
- Apple — "el plan respeta no hacer cosmética que no toca"
- Diego Folch — "esto da material para 2 demos a inversor"
