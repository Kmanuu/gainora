# Próxima sesión — qué hacer (priorizado)

> Mapa claro para Manuel tras la sesión maratón del 2026-05-22 (20 PRs).
> Las 5 visiones debatieron qué viene después y este documento es su acuerdo.

## Resumen ejecutivo

Tras esta sesión, Gainora tiene:

- ✅ Pricing publicado con 4 planes y waitlist con email automático.
- ✅ Asistente IA conversacional + Snap-Gasto con Gemini Vision.
- ✅ Modelos AEAT 303/130/390/349 con UI y backend (faltan 347/100).
- ✅ Verifactu payload XML preparado (falta envío SOAP real).
- ✅ App instalable como PWA en móvil.
- ✅ Audit log con UI para el OWNER.
- ✅ Política de rollback de migraciones + script.
- ✅ Plan Stripe documentado listo para ejecutar.

**Bloqueos comerciales pendientes:**

1. **Stripe Checkout** — sin esto, no se puede cobrar. Es lo siguiente.
2. **Verifactu real envío SOAP** — bloqueo legal post-julio 2025.
3. **Verificación dominio Resend** — para enviar desde @gainora.app.

## Las 4 cosas grandes que puede elegir Manuel

Cada una es la cabeza de un sprint de 1-3 días. Conviene **elegir una y
acabarla** en vez de empezar varias.

### Opción A: Stripe Checkout completo (1.5 días) — Diego vota A

**Por qué primero**: convierte la app de "demo" a "negocio real con ingresos".
La página /pricing ya está, la waitlist captura. Sólo falta la pasarela.

**Pre-requisito tuyo**:

- Cuenta Stripe creada (15 min en stripe.com).
- KYC ligero (DNI + IBAN, ~15 min).
- Crear 6 productos test en Stripe Dashboard (Essential mensual/anual,
  Pro mensual/anual, Max mensual/anual) — 10 min.
- Pasarme las claves: `STRIPE_SECRET_KEY=sk_test_xxx` +
  `STRIPE_WEBHOOK_SECRET=whsec_xxx` + IDs de los 6 prices.

**Lo que yo haría (1.5 días)**:

- Day 1: backend con Checkout Session + 4 webhooks + idempotencia +
  Customer Portal + schema migrations.
- Day 2 mañana: frontend (WaitlistModal → CheckoutButton + RequireFeature
  componente + upsell modal).
- Day 2 tarde: tests integration en modo test + smoke con tarjeta
  `4242 4242 4242 4242` + documentación.

**Salida**: Gainora cobra de verdad en modo test. Con un click más,
modo live cuando completes KYC bancario.

Detalle completo en `STRIPE_PLAN.md`.

---

### Opción B: Verifactu envío SOAP a AEAT (1-2 semanas) — Elena vota B

**Por qué primero**: bloqueo legal. Desde julio 2025, autónomos están
obligados a enviar facturas en tiempo real a la AEAT. Sin esto NO
podemos cobrar a usuarios reales después de esa fecha.

**Pre-requisito tuyo**:

- **Certificado FNMT** de persona física (gratis, 1-2 días de gestión).
  Ver `https://www.sede.fnmt.gob.es/certificados/persona-fisica`.
- O `cl@ve PIN` activo si lo prefieres.

**Lo que yo haría (1-2 semanas)**:

- Schema VerifactuSubmission ya hecho en PR #46.
- payload XML ya hecho en PR #46 con 12 tests.
- Falta:
  - Servicio de firma digital del XML con el certificado FNMT
    (~3 días, requiere probar formatos).
  - Cliente SOAP que se autentica con el certificado y envía al WS
    de Sede AEAT — endpoint depende del modo (test/prod).
  - Queue de reintentos con backoff (pg-boss sobre Postgres existente).
  - Manejo de respuestas: validada / rechazada (con motivo) / pendiente.
  - UI en cada factura que muestra el estado de la submission.
  - Tests integration con mock del WS AEAT (no podemos hit-test su servidor).

**Salida**: Gainora cumple el RD 1007/2023. Cualquier usuario que
emita facturas las envía automáticamente a la AEAT. Diferenciador
fuerte vs competencia que NO lo tiene (Holded sí, Quaderno sí,
Contasimple parcial).

---

### ~~Opción C: Modo asesor B2B2C~~ — **YA HECHO (tercera sesión 2026-05-22)**

**Implementado en PRs #57 + #58 + #59 tras la sesión 14:25 → 17:15.** El
modo asesor B2B2C ya está completo a falta del switcher de tenant activo
(que requiere lifting state en AuthContext y JWT re-emit; ~1h adicional
en una próxima sesión).

Entregables:

- Schema + 4 endpoints + 16 tests del servicio puro (PR #57).
- Página /asesor con lista de clientes + modal invitar + URL copiable (PR #58).
- Email automático de invitación vía Resend con escape HTML defensivo (PR #59).

El flujo end-to-end funciona: el ASESOR invita por email → cliente
recibe URL personalizada → cliente OWNER acepta con email match →
AsesorTenantAccess marca acceso activo → asesor lista sus clientes desde
/asesor. Sólo falta el switcher de tenant activo en el header.

---

### Opción C original (referencia histórica): Modo asesor B2B2C (3-4 días) — Diego vota también C

**Por qué primero**: multiplica TAM x10. Asesorías fiscales gestionan
10-200 clientes cada una. Si una asesoría usa Gainora, son 10-200
cuentas en lugar de 1. El roadmap maestro lo apuntaba como P1.

**Pre-requisito tuyo**: ninguno técnico. Sólo decidir el modelo de
precios para asesores (sale del plan Max 49,90€ pero quizás necesite
escalado por cliente — 5€ extra por cliente >50).

**Lo que yo haría (3-4 días)**:

- Schema:
  - Nuevo rol `ASESOR` en User (además de OWNER/ADMIN/EMPLOYEE/VIEWER).
  - Tabla `AsesorTenantAccess` con (asesorUserId, tenantId, grantedAt,
    permissions).
  - Endpoint INVITAR cliente: el asesor envía email al cliente, éste
    acepta y aparece en su cuenta.
- Backend:
  - Middleware `requireAsesorOrTenantMember` para todas las rutas.
  - Endpoint `GET /v1/asesor/clients` que lista tenants accesibles.
  - Switch de tenant activo en sesión (sin re-login).
- Frontend:
  - Selector de tenant en el header del AppLayout (combo box con
    búsqueda).
  - Vista /asesor/clients con KPIs por cliente.
  - Permission badge en sidebar ("Viendo como asesor de Adriana").
- Tests: aislamiento entre tenants (un asesor sólo ve los suyos).

**Salida**: Una sola cuenta Gainora gestiona N clientes. Holded ya
lo tiene; Contasimple lo tiene a medias. Gainora se pondría a la par.

---

### Opción D: Rediseño profundo de la landing (1 semana) — Adriana vota D

**Por qué primero**: si vas a hacer ads de Google o presentaciones
formales, la landing actual (mejorada en PR #50 pero aún oscura) puede
frenar conversión con autónomos tradicionales.

**Pre-requisito tuyo**:

- Una foto profesional tuya (cara visible, sonrisa moderada).
- 3-5 frases de testimonios de gente real que haya probado Gainora
  (aunque sean del entorno cercano).
- Decidir copy del hero: ¿"Tus 303 cuadrados sin sufrir" o "Control
  de rentabilidad para autónomos"? Ver opciones en DESIGN_AUDIT.md.

**Lo que yo haría (1 semana)**:

- Sprint 1 (2 días): nueva landing con tema claro institucional
  (fondo #FAFAFA, secciones bien separadas, jerarquía clara).
- Sprint 2 (1 día): testimonios + foto del fundador + sobre el
  proyecto reescrito.
- Sprint 3 (1 día): /pricing en el nuevo lenguaje visual.
- Sprint 4 (1 día): pre-renderizar /, /pricing, /legal con vite-ssg
  para mejor Lighthouse / SEO.
- Sprint 5 (medio día): tests visuales con Chromatic free tier.

**Salida**: Una landing que un autónomo de 47 años abre sin
intimidación. Mejor conversión.

---

## Las 5 visiones — cómo priorizarían ellas

- **Diego**: A → C → B → D. Stripe primero, luego TAM x10 con asesores,
  luego Verifactu como hygiene legal.
- **Elena**: B → A. Sin Verifactu real no se puede facturar a usuarios
  reales post-julio 2025. Es bloqueo legal, no negociable.
- **Marcus**: A → B. Cobrar primero, cumplir norma después. Pero ambos
  son críticos antes de tener 50 usuarios pagados.
- **Adriana**: D + A → B → C. Sin landing decente la gente no entra.
  Sin Stripe no se factura. Sin Verifactu no es legal. El modo asesor
  es bonus.
- **Apple**: lo que sea, una cosa a la vez. No empezar dos y dejarlas
  a medias.

## Mi recomendación tras la sesión maratón (síntesis actualizada)

Como **C ya está hecho** (tercera sesión 2026-05-22), las opciones reales
quedan en 3: A, B, D.

**A (Stripe) si tienes 1.5 días y puedes crear la cuenta Stripe esta
semana.** Es lo más rápido de validar (pagas tú mismo con
`4242 4242 4242 4242` y ves todo el flujo).

**Si Stripe no puede ser (porque no tienes la cuenta lista), entonces
D (rediseño landing) en paralelo a esa gestión** — no requiere
infraestructura nueva, sólo tu input de copy y foto.

**B (Verifactu real) es ineludible** pero puede esperar a julio 2025.
Hoy es 22 mayo 2026 — wait, antes dijo julio 2025, eso ya pasó. Hmm,
es bloqueo legal **ya activo**. Lo subo a prioridad alta.

**C (Modo asesor) es bonito pero tras A+B.**

## Pequeñas mejoras que no requieren tu decisión

Si no tienes tiempo para decidir entre A/B/C/D, también puedo:

1. Implementar el resto de propuestas del DESIGN_AUDIT.md (quitar
   mesh gradient, testimonios placeholder, etc.).
2. Audit retrospectivo de las 13 migrations existentes añadiendo
   bloques `-- ROLLBACK:` (Marcus lo pide).
3. Tests integration con jsdom + testing-library (cliente sin tests
   de componente todavía).
4. UI para la waitlist en /admin (lista navegable, export CSV).
5. Modelo 347 (operaciones >3.005,06€) — completar la cobertura AEAT.
6. Captura email en `/pricing` con anti-spam (honeypot + rate limit
   por IP ya hay).

Cualquiera de estas son sub-día. Bueno para semanas con menos tiempo.
