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

### Sesión autónoma 2026-05-21 (continuación) — 6 PRs mergeadas

- **PR #18** — feat(tax): `FixedCost.vatRate` explícito. Cierra Hallazgo #1.
- **PR #19** — feat(tax): `irpfBaseRate` del tenant. Cierra Hallazgo #2.
- **PR #20** — feat(tax): 303 casilla 67 (cuotas a compensar Q anterior). Cierra Hallazgo #3.
- **PR #21** — test(stress): property-based con fast-check, 15 invariantes, 500 runs/property. Sello 99.99% criterio #4.
- **PR #22** — feat(tax): `mayBeExempt` según Art. 109.2 RIRPF (ingresos año anterior). Cierra Hallazgo #4. Devuelve `mayBeExemptBasis` para transparencia al usuario.

Tests: 126 → **198 verde** (+72). 4/5 hallazgos del audit cerrados con código + tests. Hallazgo #5 (rectificativas) bloqueado esperando decisión CEO.

### Decisión revertida

- **2026-05-21** — La PR planeada "Decimal end-to-end" se descartó tras audit empírico: para `Decimal(12,2)` de Prisma, `Number(decimal)` es exacto en todo el rango y las sumas con `round2` final tienen error <1e-9 (absorbido). Marcus aceptó la cancelación tras ver los datos. Apple aplaudió la decisión. Property-based test (PR #21) captura cualquier regresión futura.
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
