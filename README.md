<h1 align="center">Gainora</h1>

<p align="center">
  <b>Rentabilidad y facturación para autónomos y agencias.</b><br>
  Clientes, contratos, horas, costes, cobros e impuestos trimestrales en una sola app, con facturas encadenadas al estilo Veri*FACTU.
</p>

<p align="center">
  <a href="https://gainora.vercel.app/login"><b>Ver la demo en vivo</b></a><br>
  Usuario: <code>demo@gainora.app</code> · Contraseña: <code>GainoraDemo2026</code><br>
  <sub>Cuenta de prueba con datos ficticios ya cargados. La primera carga puede tardar unos 50 segundos.</sub>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript_strict-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Node_22-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node 22">
  <img src="https://img.shields.io/badge/Express_5-000000?style=flat-square&logo=express&logoColor=white" alt="Express 5">
  <img src="https://img.shields.io/badge/Prisma_7-2D3748?style=flat-square&logo=prisma&logoColor=white" alt="Prisma 7">
  <img src="https://img.shields.io/badge/PostgreSQL_16-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Vitest-6E9F18?style=flat-square&logo=vitest&logoColor=white" alt="Vitest">
  <img src="https://img.shields.io/badge/Playwright-2EAD33?style=flat-square&logo=playwright&logoColor=white" alt="Playwright">
</p>

<p align="center">
  <img src="docs/dashboard.png" alt="Panel de Gainora" width="760">
</p>

---

## Qué resuelve

Un autónomo suele saber cuánto factura, pero no cuánto gana de verdad por hora ni qué proyectos le hacen perder dinero. Gainora junta horas, costes fijos y variables, contratos y facturas, y calcula la rentabilidad real de cada proyecto y lo que toca pagar de IVA e IRPF cada trimestre.

> Proyecto Intermodular del Ciclo Superior de Desarrollo de Aplicaciones Web (DAW), entregado en mayo de 2026. Es un proyecto académico y de portfolio: no se ofrece como producto comercial ni como software de facturación certificado.

## Funcionalidades principales

**Cuenta y seguridad**
- Multi-empresa real: cada registro lleva `tenantId` y no se pueden cruzar datos entre cuentas.
- 5 roles con permisos por acción (propietario, admin, empleado, lector y superadmin de soporte).
- JWT con access token de 15 min y refresh de 7 días, recuperación de contraseña con token que caduca.
- Rate limit por IP y por empresa, `Idempotency-Key` en las operaciones críticas (un doble clic no crea dos facturas), Helmet y healthchecks.

**Facturación**
- Numeración correlativa sin huecos: bloqueo de fila en Postgres dentro de una transacción de Prisma.
- Estados controlados (borrador, emitida, pagada, anulada) y facturas rectificativas con motivo.
- Cada factura emitida se encadena con la anterior con un hash SHA-256 y lleva un QR de verificación en el PDF.
- Registro de auditoría append-only por factura.

**Cobros, horas y costes**
- Cobros parciales y periódicos, con un cron diario que genera los siguientes.
- Registro de horas por proyecto y rentabilidad por proyecto (ingresos menos coste de horas y costes variables).
- Costes fijos y variables con su tipo de IVA.

**Impuestos**
- Cálculo de los modelos 303 (IVA trimestral) y 130 (IRPF trimestral), con desglose que enlaza cada cifra con sus facturas y gastos.
- Calendario fiscal con avisos antes de cada plazo.
- Tests de propiedades con fast-check sobre el motor fiscal.

**Extras**
- Validación de NIF/CIF y de NIF intracomunitario contra el servicio VIES.
- Suscripciones con Stripe (modo test): checkout, portal de cliente y webhook con verificación de firma.
- Asistente con IA que explica el trimestre en lenguaje claro; los números los calcula siempre código determinista, no el modelo.

## Arquitectura

```
client/   SPA: React 19 + Vite + TypeScript + Tailwind 4 + React Router 7
server/   API REST: Node 22 + Express 5 + Prisma 7 + PostgreSQL 16
shared/   Tipos y utilidades compartidas entre cliente y servidor
tests/    Pruebas de carga
.github/  Workflows de CI
```

Despliegue: frontend en **Vercel**, API y base de datos PostgreSQL en **Render** (plan gratuito, definido en [`render.yaml`](render.yaml)). La API se duerme si nadie la usa: la primera carga puede tardar unos 50 segundos.

## Calidad

- TypeScript en modo `strict` en cliente y servidor.
- Tests unitarios y de integración con **Vitest** en el servidor y E2E con **Playwright** en el cliente.
- Integración continua con GitHub Actions (lint, tipos y tests) y hooks de Husky antes de cada commit.

## Puesta en marcha local

```bash
# 1. Base de datos (Postgres en Docker)
docker compose up -d

# 2. Backend
cd server
cp ../.env.example .env
npm install
npm run db:push
npm run db:seed      # datos de demostración
npm run dev          # http://localhost:3001

# 3. Frontend (en otra terminal)
cd client
npm install
npm run dev          # http://localhost:5173
```

```bash
cd server && npm test             # Vitest
cd client && npx playwright test  # E2E
```

## Capturas

<p align="center">
  <img src="docs/landing.png" alt="Página de inicio de Gainora" width="760">
</p>

## Cómo se ha hecho

Lo he dirigido yo: qué construir, la arquitectura, el modelo de datos y la revisión de cada cambio. Buena parte del código la ha escrito Claude Code bajo mi supervisión, y mi trabajo ha sido definir las tareas, leer y probar lo que genera y corregirlo. Por eso el repo da tanta importancia a los tests y al tipado estricto: son la forma de comprobar que el código generado hace lo que debe.

## Autor

**Manuel Laguna Prieto** · Técnico Superior en DAW · [LinkedIn](https://www.linkedin.com/in/manuel-laguna-687518376) · manuellagunaprieto74@gmail.com
