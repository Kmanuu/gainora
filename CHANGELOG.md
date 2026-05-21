# Changelog Gainora

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

---

## [Unreleased]

### Añadido

- **2026-05-21** — `src/services/taxSummaryService.ts`: cálculo puro de los modelos 303 y 130 extraído del controller. Acepta datos ya cargados, no toca Prisma, 100% testeable.
- **2026-05-21** — 38 tests Vitest para `taxSummaryService` cubriendo: ACCRUAL/CASH, intracomunitarias, exportación, recargo de equivalencia, prorrateo de FixedCost, override manual del 130, mayBeExempt, status TO_PAY/TO_COMPENSATE.
- Infraestructura inicial de workflow autónomo (setup).

### Cambiado

- **2026-05-21** — `dashboard.controller.ts`: el bloque de cálculo fiscal (~520 líneas) reducido a wrapper de 95 líneas que solo carga datos de Prisma y delega en `taxSummaryService`. `taxModelPdf.ts` ahora importa `TaxSummaryData` del servicio.

### Documentado

- **2026-05-21** — `DECISIONS.md`: 5 hallazgos del audit 303/130 (FIXED_VAT_ASSUMED, heurística mayBeExempt, casilla 67, rectificativas, base normativa del exento) con plan de ataque por PR.
- Archivos vivos: STATUS, BACKLOG, DECISIONS, CHANGELOG, MESSAGES.
- Top-level package.json con workspaces.
- Prettier + ESLint homogéneo client/server.
- Husky + lint-staged pre-commit hooks.
- Vitest en client.
- GitHub Actions: CI on push (lint+test+build), cron diario 21:00, weekly domingo 10:00.
- Script Resend para reports.

---

## [Pre-setup] — 2026-05-20

### Contexto

- Carpeta `/Users/kmanu/Desktop/Gainora/horaspro/` desconectada completamente del proyecto original Proyecto 2GS (Vercel + Railway intactos).
- Bug conocido pendiente: sincronización factura↔cobro rota.
- Verifactu actual NO es Verifactu real (es modo "no Verifactu" con QR estético).
- Cálculos Verifactu no son 100% exactos.
- Cálculos 303 y 130 perfeccionables.
