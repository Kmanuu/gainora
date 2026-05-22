# Gainora

> Control de rentabilidad para autónomos y agencias: clientes, contratos,
> horas, costes, suscripciones y facturación legal (VeriFactu) en una sola app.

Proyecto Intermodular del Ciclo Superior **Desarrollo de Aplicaciones Web (DAW)**.
Entrega: mayo de 2026.

## Producción

- Frontend (Vercel): https://gainora.vercel.app
- API (Railway): https://gainora.up.railway.app/api

## Estructura

```
client/   SPA React 19 + Vite + TypeScript + Tailwind 4
server/   API Node + Express + Prisma + PostgreSQL
docker-compose.yml   Postgres local para desarrollo
.env.example         plantilla de variables de entorno del backend
```

## Stack

- **Frontend:** React 19, Vite 8, React Router 7, Tailwind CSS 4,
  Framer Motion, Lucide Icons.
- **Backend:** Node ≥ 22, Express 5, Prisma 7, PostgreSQL 16, JWT,
  Helmet, node-cron, PDFKit, QRCode.
- **API externa:** VIES (validación de NIF intracomunitario).
- **Despliegue:** Vercel (frontend) + Railway (API + base de datos).

## Puesta en marcha local

```bash
# 1. Base de datos local (Postgres en Docker)
docker compose up -d

# 2. Backend
cd server
cp ../.env.example .env          # ajustar JWT_SECRET, RESEND_API_KEY si aplica
npm install
npm run db:push
npm run db:seed                  # datos de demostración
npm run dev                      # http://localhost:3001

# 3. Frontend (en otra terminal)
cd client
npm install
npm run dev                      # http://localhost:5173
```

## Tests

```bash
cd server && npm test            # unit tests con Vitest
cd client && npx playwright test # E2E con Playwright
```

## Documentación viva

Estos archivos en la raíz del repo se mantienen al día con cada sesión de trabajo:

- [STATUS.md](./STATUS.md) — foto del momento actual.
- [BACKLOG.md](./BACKLOG.md) — backlog priorizado.
- [CHANGELOG.md](./CHANGELOG.md) — qué cambió en cada sesión.
- [DECISIONS.md](./DECISIONS.md) — registro de decisiones tomadas (ADR simplificado).
- [MESSAGES.md](./MESSAGES.md) — bandeja de entrada asíncrona del CEO al agente.

## Documentos técnicos clave (creados o ampliados 2026-05-22)

- [DESIGN_AUDIT.md](./DESIGN_AUDIT.md) — auditoría del diseño front por las 5 visiones.
- [STRIPE_PLAN.md](./STRIPE_PLAN.md) — plan completo de integración Stripe para cuando exista cuenta activa.
- [MIGRATIONS.md](./MIGRATIONS.md) — política de rollback de migraciones Prisma y procedimiento operativo.
- [ROADMAP_NEXT.md](./ROADMAP_NEXT.md) — mapa priorizado de las 4 opciones grandes para la próxima sesión.

## Autoría

Manuel Laguna Prieto — IES Francisco de los Ríos, Fernán Núñez (Córdoba).
