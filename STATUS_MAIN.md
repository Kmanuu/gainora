# Estado actual de `main` — 2026-05-25 (tras Olas U1-U12 completas)

**1.078 tests verde** (1.029 server + 26 client + 23 shared). **tsc verde**.
0 conflictos en 20+ merges.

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
