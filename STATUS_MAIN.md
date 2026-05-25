# Estado actual de `main` — 2026-05-25

Tras dos planes ejecutados completos (PLAN_MARATON + PLAN_UNICIDAD) y
12 merges sin conflictos:

## Métricas

- **789 tests verde**: 740 server + 26 client + 23 shared.
- **tsc verde** en server y client.
- **Build verde**: `npx prisma generate && tsc` OK.
- **0 conflictos** en los 12 merges.

## Lo que hay en `main`

### Olas PLAN_MARATON (paridad fiscal + infra)

- Ola 1 — infra hardening (migrate-down, encryption, audit diff, idempotency cron, tenant rate limit, k6 scripts).
- Ola 2 — Modelos 111/115/184/347 puros con property-based.
- Ola 3 — Verifactu SOAP local + mock AEAT + retry + doc.
- Ola 4 — ERROR_CATALOG + templates email humanos.
- Ola 5 — IGIC Canarias + TicketBAI skeleton 3 territorios.
- Ola 6 — IA proactiva: 6 reglas oportunidades + notifications.
- Ola 7 — Feature gating real (shared/features + requireFeature + useFlag).
- Ola 8 — TS strict audit + tsc verde + ampliar rootDir.
- Ola 9 — COMPARATIVA + PITCH 10 slides + ONEPAGER + DEMO_SCRIPT.
- Ola 10 — Property-based extra Verifactu + invoicePaymentSync.

### Olas PLAN_UNICIDAD (diferenciadores únicos)

- **U1 — Asistente IA real** (errores asesor, score AEAT 0-100, anomalías contables, IRPF fin año, queryParser).
- **U4 — Confianza visible** (verificador QR público, sello firma email, status público, alerta Verifactu, sin sorpresas plan, preview destructivo).
- **U6 — Vista Apple-style** (negocio en 1 minuto, cómputo continuo, comando-K, línea temporal fiscal).
- **U12 — Alma humana** (Manuel responde personal, Spotify Wrapped fiscal).

## Servicios puros añadidos (todos testeados)

```
server/src/services/
├── auditDiff.ts                    # Ola 1
├── serverEncryption.ts             # Ola 1
├── model111Service.ts              # Ola 2
├── model115Service.ts              # Ola 2
├── model184Service.ts              # Ola 2
├── model347Service.ts              # Ola 2
├── emailTemplates.ts               # Ola 4
├── igicService.ts                  # Ola 5
├── ticketBaiService.ts             # Ola 5
├── fiscalOpportunities.ts          # Ola 6
├── notificationService.ts          # Ola 6
├── verifactu/
│   ├── payloadBuilder.ts           # Ola 3
│   ├── soapClient.ts               # Ola 3
│   ├── responseParser.ts           # Ola 3
│   ├── aeatMockServer.ts           # Ola 3
│   └── retryWithBackoff.ts         # Ola 3
├── insights/                       # Ola U1
│   ├── asesorMismatch.ts
│   ├── aeatRiskScore.ts
│   ├── contableAnomalies.ts
│   ├── yearEndOptimizer.ts
│   └── queryParser.ts
├── verification/                   # Ola U4
│   ├── publicVerifier.ts
│   ├── qualityBadge.ts
│   ├── publicStatus.ts
│   ├── transportErrorAlert.ts
│   ├── planChangePreview.ts
│   └── actionPreview.ts
├── dashboard/                      # Ola U6
│   ├── businessSnapshot.ts
│   ├── invoiceImpactPreview.ts
│   ├── commandPalette.ts
│   └── fiscalTimeline.ts
└── human/                          # Ola U12
    ├── manuelInbox.ts
    └── yearlyWrapped.ts
```

## Reglas que se han mantenido durante toda la ejecución

1. NO se ha tocado layout/diseño front (regla 0 inviolable).
2. 0€ presupuesto — todo local, sin Vercel/Railway/AEAT real.
3. Sin schema Prisma nuevo aplicado — los servicios son puros y reciben
   datos como input. Cuando Manuel decida activar UI/storage, las
   migraciones se diseñan en una sesión dedicada.
4. Las 5 visiones firman cada ola.
5. tsc strict verde en cada commit (excepto Ola 8 que arregló los
   problemas heredados).

## Sin hacer (deferido por riesgo o necesidad de Manuel)

- Schema Prisma para Subscription, VerifactuSubmission, Notification,
  AuditLog expandido, MarketplaceListing, FiscalInsight — todos
  documentados pero no migrados.
- Cert FNMT real para activar Verifactu producción.
- Conectar Gemini Flash API (free tier sin clave todavía).
- WhatsApp Business Cloud API (necesita cuenta).
- Stripe (necesita claves).
- Rediseño de pantallas — espera Manuel.
- `noUncheckedIndexedAccess` — 39 errores documentados en
  `docs/TS_STRICT_AUDIT.md`.

## Próximos pasos sugeridos

1. Manuel revisa lo que hay y prioriza qué activar primero.
2. Para cada feature a activar:
   - Diseñar UI con Manuel paso a paso.
   - Aplicar migración Prisma si toca.
   - Conectar controller a servicio puro.
   - Tests integration.
3. Pre-beta 5 jun: priorizar U1 + U4 + U6 + U12-parcial.

---

_Generado tras "otra vuelta de fiabilidad" y merge limpio de 12 ramas._
