# Backlog Gainora

> Lista priorizada viva. Yo (Claude) la actualizo a medida que progresamos.
> Sincronizada con las memorias `project_pendientes_beta` y `project_roadmap_ambicion`.

**Filosofía**: ver [DECISIONS.md](./DECISIONS.md) y la memoria `feedback_filosofia`.
**Principio 0:** perfeccionar lo simple antes que añadir lo ambicioso.

---

## 🔧 FASE -1 — Setup (en curso)

- [ ] Init git, GitHub repo `gainora`, .gitignore
- [ ] Top-level package.json + workspaces
- [ ] Prettier + ESLint homogéneo client/server
- [ ] Husky + lint-staged pre-commit
- [ ] Vitest en client (server ya lo tiene)
- [ ] GitHub Actions CI (lint+test+build on push)
- [ ] GitHub Actions cron diario 21:00 + semanal domingo 10:00
- [ ] Script Resend email reports
- [ ] Routines Anthropic configuradas (cuando se autorice GitHub App)

---

## 🔴 FASE 0 — Lo simple roto/incompleto (BLOQUEANTE, ~7-10 días)

Antes que NADA del roadmap ambicioso.

- [ ] Sincronización factura↔cobro — al pagar cobro, factura queda como pagada
- [ ] Política y validación de fechas en facturas (pasado/futuro/hora)
- [ ] Numeración correlativa blindada (transacción atómica, sin huecos)
- [ ] Estados de factura blindados (borrador→emitida→pagada, no editar emitida)
- [ ] Auditoría y fix de cálculos 303/130
- [ ] Mensajes de error humanos (nada de "Error 500")
- [ ] Validación inline en formularios mientras se escribe
- [ ] Autosave de borradores
- [ ] Confirmaciones en acciones destructivas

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
