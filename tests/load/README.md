# Tests de carga con k6

> PLAN_MARATON ola 1.6 — Marcus exige saber qué pasa con 1000 facturas/segundo
> antes de venderle a un autónomo real.

## Requisitos

- Servidor Gainora corriendo en `http://localhost:3001` (Docker Compose).
- k6 instalado (`brew install k6` en mac).
- Usuario de prueba conocido (variable env `K6_USER` y `K6_PASS`).

## Cómo se ejecuta

```bash
# Login flow — sin usuario autenticado, prueba el rate limit del auth.
k6 run tests/load/login.js

# Listado de facturas — autenticado.
K6_USER=demo@gainora.app K6_PASS=demo1234 \
  k6 run tests/load/list-invoices.js

# Creación de facturas — autenticado + idempotency-key.
K6_USER=demo@gainora.app K6_PASS=demo1234 \
  k6 run tests/load/create-invoice.js
```

## Thresholds

Cada script declara sus thresholds. Si el run termina con código de salida
distinto de 0, alguno se rompió:

- `p95 < 500ms` — el 95% de las requests deben responder en menos de medio
  segundo.
- `error_rate < 1%` — menos del 1% de respuestas no-2xx (excluyendo el
  rate limiter, que es lo que se quiere probar).

## Qué NO probar con esto

- AEAT real (no se llama desde aquí — Verifactu SOAP usa mock en tests).
- Stripe (no instrumentado todavía).
- Email — Resend tiene su propio rate limit y no queremos quemar quota.

## Interpretación de resultados

- Si `p95` rompe el threshold pero `error_rate` está OK, hay cuello de
  botella (DB indexes, queries N+1). Investigar con `EXPLAIN ANALYZE`.
- Si `error_rate` sube y los errores son 429, está sonando el rate limit
  — comportamiento correcto, comprobar que el mensaje al usuario es
  humano.
- Si `error_rate` sube con 500s, hay bug. Investigar Sentry / logs.
