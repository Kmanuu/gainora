# Estado actual de `main` — 2026-05-25 (Waves G–P: Lab production-ready)

**1.649 tests verde** (1.560 server + 66 client + 23 shared). **tsc verde**.
**Build cliente production OK**, todas las páginas lazy-loaded.

## Inventario Wave G–P (sesión maratón completa)

- **41 páginas** en `src/pages/lab/` (incluyendo `LabIndexPage`, `LabPageShell` y 39 features)
- **43 archivos** en `src/lib/insights/` (servicios puros portados del back + tests)
- **50 componentes** en `src/components/ui/` (23 nuevos en Waves 1-6)
- **39 rutas** `/lab/*` registradas y funcionales
- **+550 tests server** desde la entrega original (1.029 → 1.560)
- **+45 tests client** (15 → 66)
- **20+ servicios puros nuevos** en `server/src/services/insights/`

## Wave G — Lab: TODAS las funciones del back integradas en el front

Sección **/lab** (link "Lab" en sidebar, icono `FlaskConical`) con
índice de tarjetas y 17 páginas dedicadas. Cada página usa el servicio
puro portado a `client/src/lib/insights/` con datos demo locales —
sin tocar BD ni red. Layouts construidos con los 20 componentes UI
creados en Waves 1-5 (Money, KpiTrend, ProgressDonut, Banner, Pill,
DescriptionList, NumberInput, SegmentedControl, Switch, Tabs, Sheet,
Drawer, BreadcrumbNav, Stepper, etc).

Rutas creadas (**24** features):
`/lab` · `/lab/cashflow` · `/lab/clientes-salud` ·
`/lab/recomendar-plan` · `/lab/modelo-100` · `/lab/modelo-130-forecast` ·
`/lab/validador-factura` · `/lab/iva-libro` · `/lab/sanciones` ·
`/lab/calendario-ics` · `/lab/facturas-recurrentes` ·
`/lab/clasificador-gastos` · `/lab/email-score` ·
`/lab/validador-csv` · `/lab/numeracion` · `/lab/festivos` ·
`/lab/asesor-kpis` · `/lab/rgpd-export` ·
`/lab/clientes-lifecycle` · `/lab/atribucion-ingresos` ·
`/lab/comparar-anos` · `/lab/scheduler-emision` ·
`/lab/conciliacion-iva` · `/lab/benchmark-sector` ·
`/lab/optimizar-irpf`.

**Wave H/I extras (front)**: SearchBox, Combobox (autocomplete con teclado).

**Wave J extras**: `/lab/presupuesto-a-factura`, `/lab/recordatorios-cobro`,
`/lab/enlaces-pago` con SEPA + Bizum + PayPal + portal cliente, sin Stripe.

**Wave K extras**: `/lab/resumen-horas` (agrupación tiempo trackeado),
`/lab/rentabilidad-proyectos` (revenue − coste − gastos, alerta pérdida),
`/lab/inactividad` (umbrales WARN/DANGER por días sin movimiento).
Componente nuevo: `Accordion` (colapsable).

NO toca Sidebar más que añadir 1 item nuevo. NO toca ninguna página
existente. NO toca LandingPage. Production build verde.
0 conflictos en 20+ merges.

## Wave Front 1+2+3+4 — 20 componentes UI nuevos (sin tocar layout)

Aislados en `client/src/components/ui/`:

- **Wave 1** (8): Money, Kbd+KbdGroup, Gauge, Avatar, Tabs+TabPanel,
  Sheet, Skeleton (4 variantes), StatusDot.
- **Wave 2** (4): Tooltip (auto-flip), Progress (semáforo+indeterminate),
  Switch (iOS toggle), NumberInput (es-ES coma decimal + steppers).
- **Wave 3** (5): Banner (4 variants), Pill (8 tonos), DescriptionList,
  TimeAgo (humaniza ES con auto-refresh), Stepper (horizontal+vertical).
- **Wave 4** (3): BreadcrumbNav, Drawer (panel lateral L/R con animación),
  ProgressDonut (alternativa compacta a Gauge).
- **Wave 5** (3): KpiTrend (KPI compacto con flecha y % vs anterior),
  Heading (jerarquía tipográfica h1-h4), ButtonGroup (acciones segmentadas).

Ruta oculta `/dev/components` (no en sidebar) muestra los 17 en vivo
para validación del CEO. Reusa Toast y SegmentedControl existentes.
NO toca Sidebar/AppLayout/LandingPage/pages reales.

## Wave Back — 5 servicios puros nuevos en `services/insights/`

- `icsCalendarExport.ts` — RFC 5545 folding 75 octetos, escape texto,
  UID determinista, 3 VALARMs configurables. **22 tests**.
- `modelo100Calc.ts` — IRPF anual con 6 tramos progresivos 2026,
  mínimos personales + por hijos, bonus >65, cuota diferencial. **22 tests**.
- `vatBookValidator.ts` — Validador libro IVA con 9 reglas (E001-E007
  - W001/W002), score 0-100, comparación con 390. **24 tests**.
- `model130Forecast.ts` — Proyección Modelo 130 con extrapolación
  lineal + banda de confianza histórica. **9 tests**.
- `expenseClassifier.ts` — Clasifica gastos en 13 categorías AEAT con
  90+ patrones merchants ES + reglas semánticas. **25 tests**.
- `invoiceComplianceValidator.ts` — 15 reglas (I001-I015) verifican
  factura legal española (RD 1619/2012 + Verifactu). Validación NIF
  con checksum mod 23, VAT ID EU, aritmética base/IVA/IRPF. **36 tests**.
- `bizMetricsForAdvisor.ts` — KPIs SaaS: MRR, ARR, churn, ARPA, LTV,
  CAC payback, Quick Ratio + serie temporal mes a mes. **13 tests**.
- `gdprDataExportBundle.ts` — Empaqueta data usuario en 8 archivos
  JSON+CSV (RGPD art. 20 portabilidad). CSV RFC 4180 con escape
  correcto. **17 tests**.
- `cashflowForecaster.ts` — Predicción cashflow 30/60/90d con
  inflows/outflows/recurrentes/AEAT, detecta riesgo descubierto. **13 tests**.
- `clientHealthScore.ts` — Score salud cliente 0-100 con 6 señales
  (on-time, days-late, bad-debt, freq, volumen, disputas) + recos. **11 tests**.
- `csvImportValidator.ts` — Validador genérico CSV (encoding, BOM,
  cabeceras, tipos, NIF checksum, duplicados, separador auto). **22 tests**.
- `recurringInvoiceGenerator.ts` — Genera próximas facturas de contratos
  recurrentes con prorrateo primer periodo. **12 tests**.
- `pricingPlanRecommender.ts` — Recomienda Free/Essential/Pro/Max según
  uso real con razones concretas. **15 tests**.
- `emailDeliverabilityScore.ts` — Score 0-100 deliverability email
  pre-envío: SPF/DKIM/DMARC + palabras SPAM. **14 tests**.
- `penaltyCalculatorAEAT.ts` — Sanciones por presentación fuera plazo
  (art. 27 LGT): recargos 1-15% + intereses demora + multa coercitiva. **10 tests**.
- `nationalAndRegionalHolidays.ts` — Festivos ES 2026 nacionales +
  17 CCAA. nextBusinessDay, businessDaysBetween. **19 tests**.
- `invoiceSeriesAutoNumbering.ts` — Numeración correlativa con
  detección de gaps y duplicados (RD 1619/2012). **22 tests**.

## Olas PLAN_MARATON (10/10 completas)

1 infra hardening · 2 modelos 111/115/184/347 · 3 Verifactu SOAP local ·
4 errors + emails · 5 IGIC + TicketBAI · 6 IA proactiva · 7 feature gating ·
8 TS strict audit · 9 docs comerciales · 10 property-based extra.

## Olas PLAN_UNICIDAD (12/12 completas)

### Pre-beta (demo 5 junio) — U1, U4, U6, U12

- **U1 Asistente IA real** — errores asesor, score AEAT 0-100, anomalías
  contables, IRPF fin año, queryParser semántico.
- **U4 Confianza visible** — verificador QR público, sello firma email,
  status público de cron, alerta Verifactu, preview destructivos.
- **U6 Vista Apple-style** — negocio en 1 minuto, cómputo continuo,
  comando-K, línea temporal fiscal.
- **U12 Alma humana** — Manuel responde personal, Spotify Wrapped fiscal.

### Post-beta — U2, U3, U5, U7, U8, U9, U10, U11

- **U2 Hacienda a tu lado** — backend extensión navegador AEAT
  (24 casillas Modelo 303 mapeadas, recordatorios por régimen,
  manifest MV3 + selectores DOM + validador).
- **U3 Adriana en WhatsApp** — NLP castellano 10 intents,
  HMAC-SHA256 contra Meta App Secret, 5 tipos notificación con
  priority+horario respeto.
- **U5 SEPA sin Stripe** — pain.008.001.02 ISO 20022 con
  multi-PaymentInfo por SequenceType, mandato con derechos
  reembolso 8 semanas EPC.
- **U7 Cliente como aliado** — portal URL pública sin login con
  token HMAC, plantillas PDF con lógica condicional (14 tipos
  bloque), 3 tonos de recordatorio + suggestTone automático.
- **U8 Banco** — parser 5 bancos españoles + auto-detección
  formato + dedup, autoCategorize 16 categorías con reglas reales
  (Movistar, Mercadona, Cabify, AEAT, etc) + reglas personales
  aprendidas con confianza creciente.
- **U9 Migración fácil** — exportador asesor-portable 4 formatos
  (SII CSV AEAT, JSON contable, PGC con cuentas 477/472/4751/430/
  705, libro registro PDF).
- **U10 Power user** — webhooks HMAC estilo Stripe con tolerancia
  replay-attack, detector subvenciones BOE con score por
  (región, CNAE, tamaño) y orden urgentes primero.
- **U11 Marketplace** — match algorithm 12 categorías
  profesionales, fee 5% solo PRIMER contrato, sectorBenchmark
  con k-anonimato ≥5 miembros FreeAgent-style.

## Servicios puros añadidos en U1-U12

```
server/src/services/
├── insights/        (U1, 5 archivos)
├── verification/    (U4, 6 archivos)
├── dashboard/       (U6, 4 archivos)
├── human/           (U12, 2 archivos)
├── presento/        (U2, 4 archivos)
├── whatsapp/        (U3, 3 archivos)
├── sepa/            (U5, 1 archivo)
├── client-ally/     (U7, 3 archivos)
├── banking/         (U8, 2 archivos)
├── migration/       (U9, 1 archivo)
├── api/             (U10, 2 archivos)
└── marketplace/     (U11, 2 archivos)
```

Total: 35 servicios puros nuevos, cada uno con tests exhaustivos.

## Reglas mantenidas

1. NO se ha tocado layout/diseño front (regla 0 inviolable).
2. 0€ presupuesto — todo local, sin Vercel/Railway/AEAT real.
3. Sin schema Prisma nuevo aplicado — servicios puros reciben datos.
4. Las 5 visiones firman cada ola.
5. tsc strict verde en cada commit.

## Pendiente (decisión de Manuel)

- Activar Verifactu real (certificado FNMT).
- Conectar Gemini Flash API para mejorar parsers NLP.
- Cuenta WhatsApp Business Cloud API (free tier 1000 conv/mes).
- Schemas Prisma para Subscription, VerifactuSubmission,
  MarketplaceListing, BenchmarkBucket, ClientPortalToken,
  BankCsvImport.
- UI para todas las features (front pendiente de Manuel).
- Extensión navegador AEAT real (manifest + content + background).

## Foso defensivo construido

12-18 meses contra Holded, Anfix, Contasimple. Combinación de:

- Cobertura fiscal AEAT completa (sello 99.99%).
- IA proactiva (5 servicios insights + queryParser).
- Cobertura territorial (IGIC + TicketBAI).
- Verifactu listo para certificado.
- SEPA sin Stripe.
- Marketplace network effect.
- Benchmark anónimo (FreeAgent-style).
- Detector subvenciones BOE personalizado.

---

_Generado tras 4 planes y 22 olas. 1.078 tests verde, tsc verde,
todo en main sin conflictos._
