# Visual Eyes — Copiloto visual del agente

Sistema de screenshots automáticos para que el agente LLM (sin navegador) pueda "ver" cambios en el front antes y después de tocar código.

## Flujo

```bash
# 1) Captura estado actual ANTES de tocar nada
PHASE=baseline npx playwright test visual-eyes/

# 2) Haz cambios en código

# 3) Captura estado nuevo
PHASE=after    npx playwright test visual-eyes/

# 4) Genera reporte de diferencias
node visual-eyes/diff-report.mjs

# Lee visual-eyes/REPORT.md para ver qué pantallas cambiaron
```

## Páginas capturadas

15 páginas × 2 viewports (desktop 1440×900 + mobile 390×844) = 30 snapshots por phase.

Públicas: landing, login, register, legal-privacy, legal-terms.

Privadas (con login automático `owner@agencia-demo.com` / `password123`): dashboard, clientes, proyectos, planes, cobros, facturas, horas, costes-fijos, costes-variables, informes, ayuda, ajustes, lab-index.

## Requisitos previos

- Backend Express en `:3001` arrancado y BD con migraciones aplicadas.
- Frontend Vite en `:5173`.
- Usuario seed `owner@agencia-demo.com` existente.

Playwright reutiliza servidores ya arrancados (`reuseExistingServer: true` en dev).

## Notas

- Las imágenes pueden cambiar por animaciones/timestamps. Aceptable diferencia <5%.
- Si el reporte indica `🟡 cambió` en páginas que NO tocaste, sospecha de:
  - Skeletons en distinto frame
  - Hora del día (TimeAgo)
  - Datos seed nuevos
- Hago commit del baseline cuando se cierra una página rediseñada.
