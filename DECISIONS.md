# Decisions Log — Gainora

> Decisiones tomadas que NO se re-debaten. Formato ADR simplificado.
> Si una decisión cambia, no la borres: añade una nueva entrada superando la anterior.

---

## 2026-05-20 — Stack de IA

**Decidido:** Gemini Flash free tier (1M tokens/día) + Groq Llama 3.1 70B + Ollama local en desarrollo.
**Razón:** 0€ presupuesto, suficiente calidad para la beta. Arquitectura "LLM decide qué calcular + código determinístico calcula" garantiza fiabilidad de cifras.
**Migración futura:** BYOK (cliente pone su API key) o tier Premium AI cuando escale.

## 2026-05-20 — Forma jurídica

**Decidido:** persona física por ahora. Marca registrada cuando haya presupuesto.
**Razón:** 0€ presupuesto. SL solo cuando llegue primer cliente serio o inversor.

## 2026-05-20 — Filosofía del producto (3 principios + principio 0)

**Decidido:** ver memoria `feedback_filosofia`. Principio 0: perfeccionar lo simple antes que añadir lo ambicioso. Tres principios: fiabilidad absoluta, comodidad UX, ambición alta.
**Razón:** Acordado con CEO. Marco de evaluación de toda decisión de producto.

## 2026-05-20 — Workflow CEO + agente

**Decidido:** modelo "abre Mac → continúa → yo curro horas" + Routines nocturnas en cloud Anthropic + GitHub Actions para tests/reports.
**Razón:** maximiza autonomía del agente, minimiza trabajo humano del CEO.

## 2026-05-20 — Canal de comunicación asíncrona

**Decidido:** GitHub Issues + GitHub mobile app para bloqueos. Email (Resend) solo para informes unidireccionales (diario, weekly, alertas).
**Razón:** push notifs nativas, sin infra extra, queda histórico ligado al código.

## 2026-05-20 — Base de datos

**Decidido:** PostgreSQL 16. Local via Docker para desarrollo. Sin Railway en esta carpeta (carpeta original Proyecto 2GS sí lo usa, no se toca).
**Razón:** stack ya implementado, Prisma 7 lo soporta, free tier abundante.

## 2026-05-20 — Repo

**Decidido:** repo nuevo `Kmanuu/gainora-app` privado en GitHub, separado del de Proyecto 2GS (que conserva el nombre `gainora`). Git inicializado en `/Users/kmanu/Desktop/Gainora/horaspro/`.
**Razón:** desacoplar completamente del proyecto que están corrigiendo los profesores. GitHub Pro Student lo cubre gratis. Se descartó renombrar el repo del insti por riesgo no nulo en las integraciones Vercel/Railway.

## 2026-05-20 — Modelo a usar en Routines

**Decidido:** Claude Sonnet (no Opus) en Routines.
**Razón:** 5x más barato en tokens, calidad sobrada para tareas acotadas. Reserva Opus para sesiones interactivas complejas.

## 2026-05-20 — Estrategia de tests

**Decidido:** Vitest (unit + integration) + Playwright (E2E). E2E corre solo en GitHub Actions (Routines tienen bug conocido con Playwright). Postgres preinstalado en entorno Routine cubre integración.
**Razón:** stack ya soportado, alternativa Selenium descartada por complejidad.

## 2026-05-20 — Branches y permisos GitHub

**Decidido:** Routines y Claude solo pushean a ramas `claude/*`. `main` blindado. PRs revisados por usuario antes de merge.
**Razón:** comportamiento por defecto de la Claude GitHub App. Implementa naturalmente la revisión humana semanal.

## 2026-05-21 — Auditoría 303/130: hallazgos y plan

**Decidido:** extraer el cálculo de `computeTaxSummary` a `src/services/taxSummaryService.ts` (puro, sin Prisma, testeable). PR de hoy fija el comportamiento actual con 38 tests y documenta los hallazgos. Cada hallazgo se ataca en una PR siguiente.

**Hallazgos del audit (todos LIMITACIONES CONOCIDAS hoy):**

1. **`FIXED_VAT_ASSUMED = 21`** — todos los FixedCost se asumen al 21% IVA. Si un gasto recurrente está al 10% (algunos suministros) o exento (alquileres de oficina sin IVA, seguros), el IVA soportado del 303 sale inflado. Fix: añadir columna `vatRate` al modelo `FixedCost` con default 21, migración + UI para editar por gasto.

2. **`mayBeExempt` heurística con base 15% hardcoded** — `irpf / (net * 0.15) > 0.7`. Asume IRPF al 15%, pero los nuevos autónomos retienen al 7% (primeros 3 años, Art. 95.1 RIRPF). Para alguien al 7% la heurística siempre dará false. Fix: leer el % de retención efectivo del settings del tenant, o calcular el % real de IRPF retenido sobre la base imponible total facturada.

3. **303 sin casilla 67 (cuotas a compensar de periodos anteriores)** — `result = repercutido - soportado` directo. La AEAT permite arrastrar el "TO_COMPENSATE" del Q anterior y restarlo. Fix: leer `taxOverrides.model303[year][q-1]` para el remanente arrastrable y restar en `compute303`.

4. **Facturas RECTIFICATIVAS no contempladas** — el filtro ACCRUAL acepta solo `ISSUED`/`PAID`. Si una factura está en estado `RECTIFYING` (rectificativa emitida) debería compensar (restar IVA repercutido). Pendiente: revisar el flujo de rectificativas con el resto del backlog y decidir si entran ahora o tras la beta.

5. **Heurística mayBeExempt podría ser misleading** — el RIRPF Art. 109.2 exime del 130 si >70% de los ingresos del año ANTERIOR llevaron retención. El cálculo actual usa los ingresos del Q en curso, lo que no se ajusta a la norma. Documentar como "indicativo" en la UI y, en una PR posterior, cambiar a usar facturación del año anterior.

**Razón:** estos puntos no rompen nada en el camino crítico de la beta (los números siguen siendo razonables para autónomos en régimen general al 21% con retención al 15%), pero son inexactitudes que mencionar antes del 5 junio sería una mentira. Documentar hoy + tests pinning + PRs siguientes que vayan resolviéndolas una a una.

**How to apply:** PR siguiente: `feat(tax): FixedCost.vatRate explícito` — modelo + migración + cálculo + tests + UI.

## 2026-05-20 — Primera Routine creada

**Decidido:** una sola Routine inicial conservadora: `Gainora — Nightly Auto-Coder`, cron `0 20 * * *` (22:00 Madrid CEST), modelo Sonnet, bounded a 1 tarea AUTO_SAFE o ítem de deuda técnica por noche.
**ID:** `trig_01Tgs5eLYdo1gXf47jBdepse`
**URL:** https://claude.ai/code/routines/trig_01Tgs5eLYdo1gXf47jBdepse
**Razón:** validar el ciclo end-to-end con una sola Routine antes de expandir. Si funciona bien tras 1-2 noches, añadiremos más (mañana de planificación, buffer diurno, etc.). Si no funciona, ajustamos prompt o quitamos. 1/15 del cap diario consumido.
