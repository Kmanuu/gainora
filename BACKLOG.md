# Backlog Gainora

> Lista priorizada viva. Yo (Claude) la actualizo a medida que progresamos.
> Sincronizada con las memorias `project_pendientes_beta` y `project_roadmap_ambicion`.

**Filosofía**: ver [DECISIONS.md](./DECISIONS.md) y la memoria `feedback_filosofia`.
**Principio 0:** perfeccionar lo simple antes que añadir lo ambicioso.

---

## 🔧 FASE -1 — Setup (casi cerrado)

- [x] Init git, .gitignore robusto, primer commit local (`0a80d64`)
- [x] Top-level package.json con scripts unificados
- [x] Prettier + EditorConfig + lint-staged
- [x] Husky pre-commit funcionando
- [x] GitHub Actions CI (lint + test-server + Postgres + build-client + E2E)
- [x] GitHub Actions cron diario 19:00 UTC + weekly domingo 08:00 UTC
- [x] Scripts Resend para email diario/semanal
- [ ] **Pendiente usuario**: `gh auth login` + crear repo GitHub + push inicial
- [ ] **Pendiente usuario**: cuenta Resend + secret en GitHub
- [ ] **Pendiente usuario**: autorizar Claude GitHub App + activar Routines
- [ ] Vitest en client (diferido, no bloqueante)

---

## 🔴 FASE 0 — Lo simple roto/incompleto (BLOQUEANTE, ~7-10 días)

Antes que NADA del roadmap ambicioso.

- [x] ~~Sincronización factura↔cobro — al pagar cobro, factura queda como pagada~~ → PR #1
- [x] ~~Política y validación de fechas en facturas (pasado/futuro/hora)~~ → PR #2
- [x] ~~Numeración correlativa blindada~~ → audit 2026-05-20: ya implementado en `issueInvoice` con `prisma.$transaction` + `invoiceSeries.update({ increment: 1 })` (lock de fila Postgres). Sin huecos posibles.
- [x] ~~Estados de factura blindados~~ → audit 2026-05-20: `updateInvoice`, `deleteInvoice`, `issueInvoice`, `voidInvoice` ya validan transiciones de estado con mensajes humanos en `AppError(409, ...)`.
- [x] ~~Auditoría y fix de cálculos 303/130~~ → **TODOS los hallazgos cerrados** en sesión 2026-05-21 (PRs #17–#26):
  - [x] ~~FixedCost.vatRate explícito~~ → PR #18
  - [x] ~~303 casilla 67 (cuotas a compensar de Q anterior)~~ → PR #20
  - [x] ~~`mayBeExempt` usa % retención del tenant settings~~ → PR #19
  - [x] ~~`mayBeExempt` usa ingresos año ANTERIOR (Art. 109.2 RIRPF)~~ → PR #22
  - [x] ~~RECTIFICATIVAS con `RectificationReason` (RD 1619/2012 Art. 15)~~ → PR #24
- [x] ~~Stress-test property-based del motor fiscal~~ → PR #21 (15 invariantes, fast-check, 500 runs/property)
- [x] ~~Surfacing UI: "ver desglose" del 303/130~~ → PRs #25 (backend) + #26 (frontend)
- [x] ~~**Sello de fiabilidad 99.99%** sobre el módulo fiscal~~ → **CONCEDIDO** 2026-05-21 (5/5 criterios)
- [x] ~~Mensajes de error humanos~~ → PR #3 (errorHandler + traducción Prisma + referencias correlables)
- [ ] Validación inline en formularios mientras se escribe
- [ ] Autosave de borradores
- [ ] Confirmaciones en acciones destructivas

### Deuda técnica del setup (a sacar de soft-fail)

- [x] ~~Configurar `webServer` en `playwright.config.ts` para que E2E arranque server+client en CI~~ → ya configurado.
- [x] ~~Añadir Vitest config al client (tests unitarios) + primeros tests~~ → ya configurado, 66 tests verdes.
- [x] ~~Quitar `continue-on-error` de lint/E2E~~ → ya no existen en `ci.yml` (hard-fail activo).

### 🔴 CI en `main` rota desde 2026-05-27 (hallazgo Routine 2026-06-16)

El último commit en `main` (`534fce8`, 2026-05-27) dejó el job **"Lint client"** en rojo, y como `build-client` depende de `lint-client` en `ci.yml`, lleva ~3 semanas sin ejecutarse el build real. Nadie lo ha notado porque no se ha abierto ninguna PR desde entonces.

- **AUTO_SAFE** (hecho parcialmente esta noche, PR pendiente de revisión): 12 errores ESLint `no-unused-vars` eliminados (imports/variables muertas, sin tocar lógica) → de 36 a 24 errores.
- **Quedan 24 errores ESLint**, todos de `eslint-plugin-react-compiler` / `react-hooks`, requieren revisar lógica (no son mecánicos):
  - "Cannot call impure function during render" (`DevComponentsPage.tsx`)
  - "Calling setState synchronously within an effect" (`FixedCostsPage.tsx`, `InvoicesPage.tsx`, `ValidarNifPage.tsx`, `VarCostsPage.tsx`)
  - "This value cannot be modified" (`UpgradeModal.tsx`, `Tooltip.tsx`, `PricingPage.tsx`)
  - Hook condicional (`AiInsightsCard.tsx:128`, posible bug real, revisar con cuidado)
  - `react-refresh/only-export-components` en varios `components/ui/*` (requiere separar constantes/componentes a ficheros nuevos)
- **Además, el `npm run build` del client falla con 8 errores de TypeScript pre-existentes** (no relacionados con lint, verificado con `git stash`), independientes de lo anterior:
  - `AiInsightsCard.tsx`, `InvoiceAiReviewPanel.tsx` — prop `style` no existe en el tipo de icono
  - `SearchBox.tsx` — `size` choca con `InputHTMLAttributes.size` (number vs 'sm'|'md')
  - `DashboardPage.tsx` — `overdueAmount`/`overdueCount` no existen en `CollectionsHealth`
  - `SettingsPage.tsx` — `activeClientsCount` no existe en el tipo de tenant
  - `IgicCalculatorLabPage.tsx` — prop `size` no existe en `NumberInputProps`
  - `Modelo100LabPage.tsx` — `Dispatch<SetStateAction<number>>` usado como `ReactNode`

**Por qué no lo arreglé todo esta noche:** son ~9 archivos con fixes de lógica real (no mecánicos), excede el bounded de una Routine nocturna. Mejor trocear en 2-3 PRs pequeñas las próximas noches.

---

## 🟠 FASE 1 — Basics pulidos + comodidades + features expo (~3-4 sem)

### Basics pulidos

- [ ] Botones directos en menú proyecto (cobro/factura/contrato/horas/gasto)
- [ ] Preview en tiempo real del PDF de factura
- [ ] Validación VIES en tiempo real mientras se escribe NIF
- [ ] Auto-completado por NIF empresarial (BORME)
- [ ] Auto-completado por código postal
- [ ] Detección de duplicados de cliente al crear
- [ ] Scoring fiabilidad clientes (semáforo)
- [ ] Margen y rentabilidad en tiempo real por proyecto
- [ ] Adjuntos a facturas
- [ ] Recordatorios automáticos pre-vencimiento al cliente
- [ ] Tracking de apertura de factura
- [ ] Conciliación con extracto bancario (CSV→matching)

### Comodidad

- [ ] Tutorial guiado interactivo del ciclo completo
- [ ] Modo demo / mock borrable o aislado del dashboard
- [ ] Modo oscuro/claro/sistema
- [ ] Cmd+K búsqueda global
- [ ] Atajos de teclado
- [ ] Templates de proyecto/factura clonables
- [ ] Facturas recurrentes
- [ ] Bulk actions en listas
- [ ] Filtros guardados como vistas
- [ ] Inbox / centro de notificaciones
- [ ] Activity feed / timeline por cliente y proyecto
- [ ] Drag & drop universal
- [ ] Catálogo de productos/servicios
- [ ] Transparencia de cálculos (botón ⓘ "¿de dónde sale esto?")

### Features ambiciosas expo (las 3 demo killers)

- [ ] **OCR + IA de gastos** (foto ticket → estructurado vía Gemini Flash)
- [ ] **Asistente fiscal contextual con IA** (conversación con datos propios)
- [ ] **Copiloto de negocio** (análisis cliente nuevo/conocido/fiel, sugerencia precio)
- [ ] **Verifactu REAL** (hash encadenado + envío SOAP AEAT)

---

## 🟡 FASE 2 — Diferenciadores fuertes (post-expo si no llegamos)

- [ ] Conciliación bancaria con IA completa
- [ ] Portal cliente público con login
- [ ] Modelos AEAT extras: 111, 115, 347, 349, 390
- [ ] Sección "Herramientas profesionales" (BORME, IBAN, demora, divisas BCE, QR-Bizum)
- [ ] Multidivisa con tipos BCE
- [ ] Multi-idioma (ES/CA/EN)
- [ ] Branding completo del PDF (logo, colores)
- [ ] Galería de plantillas PDF
- [ ] Tags / etiquetas custom
- [ ] Webhooks
- [ ] Roles granulares + 2FA
- [ ] Audit log completo
- [ ] Time tracking start/stop
- [ ] Análisis mensual narrado
- [ ] Benchmarking anónimo sectorial

---

## 🟢 FASE 3 — Roadmap visible (post-expo / Q3-Q4 2026)

- [ ] Open Banking PSD2 (cobros automáticos)
- [ ] Presentación directa modelos AEAT con certificado
- [ ] Firma electrónica integrada propia
- [ ] Modo asesor multi-cliente
- [ ] Compliance LOPD/RGPD automatizado
- [ ] Asistente de subvenciones públicas
- [ ] Exportes a ContaPlus/A3/Sage/Holded
- [ ] Asientos contables automáticos PGC
- [ ] Time tracker desktop (Tauri)
- [ ] API pública
- [ ] App nativa móvil
- [ ] Negociador IA con cliente final
- [ ] Análisis de contratos con IA
- [ ] Compliance ampliado: registro horario, hojas reclamaciones
- [ ] Gastos por email reenviado (`gastos@gainora.app`)
- [ ] Voz a gasto/factura
- [ ] Auditoría continua
- [ ] Salud del negocio dashboard
- [ ] Análisis ABC clientes
- [ ] Predicción de impagos

---

## 🏷️ Etiquetas

- `AUTO_SAFE` — apto para Routines nocturnas (cambio pequeño, bounded, con tests)
- `INTERACTIVE_ONLY` — solo en sesión interactiva con Claude (arquitectura, decisiones)
- `🔴 needs-input` — bloqueado esperando decisión del usuario
- `🔥 urgent` — prioridad máxima inmediata
