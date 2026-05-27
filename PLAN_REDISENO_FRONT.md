# Plan rediseño front + activación IA — 2026-05-26

## Contexto

CEO retira regla "front lo guía CEO" y delega rediseño + integración real de las 40+ features del Lab en sus páginas naturales. **Una sola oportunidad seria** — rollback completo si fallo.

## Stack decidido (tras investigación)

- **UI**: shadcn/ui sobre Tailwind 4 (ganador 2026, Linear/Mercury/Vercel). Componentes copiados al repo, sin runtime extra. Bloques de shadcnblocks/Magic UI para landing/pricing.
- **Ojos**: Playwright `toHaveScreenshot()` local + mi sistema `visual-eyes/` (screenshots PNG en disco que leo con Read multimodal). Opcionalmente Playwright MCP si Manuel lo configura (`claude mcp add playwright npx @playwright/mcp@latest`).
- **IA real**: Gemini 2.5 Flash (free tier inicial, ~$1.5/mes a 50K req con cache). Proxy backend, NO cliente directo. Híbrido rule-based + LLM.
- **Patrón migración**: Strangler Fig + feature flag por ruta. NO big-bang.

## Reglas operativas (memoria + nueva)

1. Screenshot **baseline** antes de tocar página.
2. Cambios incrementales (no migrar archivos enteros de golpe).
3. Screenshot **after**, comparar con baseline, verificar no-regresión.
4. Commit y avanzar a siguiente página solo si visual OK.
5. NUNCA romper login/navegación/datos.
6. NUNCA superponer botones unos sobre otros.

## Fases

### Fase 0 — Setup (HOY)

- [x] Investigación stack
- [x] `visual-eyes/` con script Playwright + diff
- [x] Capturar baseline 30 páginas (desktop+mobile)
- [ ] Instalar shadcn/ui CLI + 5 componentes base (Button, Card, Input, Dialog, Tabs)
- [ ] Definir CSS variables de marca en `tokens.css` (heredar del look actual)

### Fase 1 — Dashboard (integración reales)

**Objetivo**: dashboard deja de ser KPIs sueltos, pasa a ser comando central.

Aditivo (NO rediseñar layout):

- **Banner top** con alertas urgentes (RenewalAlerts CRITICAL/URGENT + cashflow risk + AEAT vencimiento próximo)
- **Widget Cashflow 30/60/90** con ProgressDonut y serie días
- **KPIs enriquecidos**: cada KPI existente reemplazado por KpiTrend (flecha + % vs mes anterior)
- **Tarjeta "Acción de la semana"**: ExecutiveSummary headline + 1 botón
- Modelo 130 forecast pequeño widget si estamos a mitad de trimestre

### Fase 2 — Clientes (enriquecer cards)

**Objetivo**: cada cliente muestra salud y lifecycle, no sólo nombre.

- En cada Card: Pill HealthScore (color) + Pill Lifecycle (NEW/ACTIVE/DORMANT/etc) + total facturación 12m
- Al abrir cliente: tabs "Resumen / Facturas / Salud / Comunicación"
- Sección "Inactivos a recuperar" automatizada con `inactivityDetector`

### Fase 3 — Facturas (validador + auto-numbering)

- **Modal "Nueva factura"**: sugerir próximo número auto (numbering)
- Botón "Validar antes de emitir" → modal con 15 reglas de InvoiceComplianceValidator
- Botón "Mejor fecha emisión" → DueDateScheduler
- Tras emitir: botón "Generar enlaces pago" (PaymentLinks)

### Fase 4 — Cobros (recordatorios + sanciones)

- Cada factura vencida muestra "Próximo recordatorio" (ReminderSchedule)
- Si lleva >30d tarde: banner penalty proyectado AEAT
- Vista calendario de recordatorios programados

### Fase 5 — Informes (calculadoras fiscales)

- Tabs nuevos: Modelo 100 IRPF, Modelo 130 forecast, Conciliación IVA ↔ 303, Comparativa años
- Botón "Exportar calendario .ics"
- Botón "Optimizar IRPF fin año"

### Fase 6 — Ajustes (plan + RGPD + festivos)

- Card "Tu plan recomendado" usando PricingPlanRecommender
- Botón "Descargar mis datos (RGPD)" → bundle 8 archivos
- Selector CCAA para festivos personalizados

### Fase 7 — IA real (backend + frontend)

Backend:

- `npm i @google/genai` en server
- `services/llm/{provider,promptBuilder,rateLimit}.ts`
- Endpoint `/api/assistant/chat` (SSE streaming) + `/api/assistant/parse` (JSON)
- Feature flag `AI_ENABLED` por plan (Pro/Max only)
- Anti-alucinación: LLM extrae intent, mis servicios puros calculan, LLM redacta

Frontend:

- Botón flotante chat global (esquina inferior derecha)
- Componente Drawer con chat + streaming
- Sugerencias rápidas: "¿Cuánto IVA pagaré este trimestre?", "¿Qué clientes me deben?"

### Fase 8 — Landing (opcional, low priority)

- Llenar el "vacío negro" tras la calculadora con secciones: Testimonios, Comparativa Holded, FAQ, CTA final
- Usar bloques de shadcnblocks (landing-blocks)

## Orden de ejecución

1. Setup shadcn (30 min)
2. Fase 1 Dashboard (1h)
3. Fase 2 Clientes (1h)
4. Fase 3 Facturas (1.5h)
5. Fase 7 IA backend (2h)
6. Fase 7 IA frontend (1h)
7. Fase 4-5-6 según tiempo restante
8. Fase 8 Landing al final si queda tiempo

## Estimación

- Setup + Fases 1-3: 4h
- IA backend+frontend: 3h
- Fases 4-6: 2-3h cada una
- Landing: 2h

Total: 1-2 días intensos con commits visibles cada hora.

## Criterios de éxito

- Manuel entra y ve diferencia inmediata en Dashboard
- Cada función del Lab tiene su sitio natural y es DESCUBRIBLE
- IA responde en castellano sobre sus datos
- 0 regresiones visuales en flujos existentes (verificado por visual-eyes)
- tsc + tests verde tras cada commit
