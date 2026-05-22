# Pendientes que requieren TU intervención

> Manuel: cuando tengas un rato, estas son las tres cosas que necesitan
> que tú hagas algo antes de que Claude pueda implementarlas.
> Cada una está totalmente preparada — sólo tienes que ejecutar los
> pasos de abajo y Claude termina lo demás.
>
> Orden recomendado: **Stripe (A)** primero (es lo que más rápido
> convierte la app en negocio), luego cuando tengas tiempo el **diseño
> (D)** y por último **Verifactu (B)** (más burocrático).

---

## A) Activar Stripe Checkout — necesidad: cuenta + claves

**Tiempo tuyo: ~30 min total**, repartidos en 2 momentos.

**Para qué sirve**: hasta que esto esté, /pricing es un escaparate —
los usuarios se apuntan a la waitlist pero no pueden pagar. Con esto
activado, Gainora cobra de verdad.

### Paso A1 — Crear cuenta Stripe (15 min)

1. Ve a https://dashboard.stripe.com/register
2. Email: el tuyo. Password fuerte (gestor de contraseñas).
3. País: España. Tipo: Individual / Sole proprietor (autónomo).
4. Activa la cuenta de **modo test** primero (no necesita KYC).
5. Cuando te pida cuenta bancaria, sáltatelo — sólo necesitas modo
   test para empezar.

### Paso A2 — Crear los 3 productos en Stripe (10 min)

En el Dashboard de Stripe → **Productos** → **+ Add product**:

1. **Essential** (9,90€/mes y 95€/año)
   - Name: `Gainora Essential`
   - Price: `9.90 EUR` recurring monthly
   - Add another price: `95.00 EUR` recurring yearly
2. **Pro** (19,90€/mes y 190€/año)
   - Name: `Gainora Pro`
   - Same pattern: 19.90 monthly + 190 yearly
3. **Max** (49,90€/mes y 480€/año)
   - Name: `Gainora Max`
   - Same pattern: 49.90 monthly + 480 yearly

Tras crear cada producto, copia los **price IDs** (algo como
`price_1Q...`) — los necesito.

### Paso A3 — Configurar webhook (5 min)

Dashboard → **Developers** → **Webhooks** → **+ Add endpoint**:

- Endpoint URL: `https://TU_DOMINIO_GAINORA/api/webhooks/stripe`
  (en local: usa `ngrok http 3001` y pon la URL pública que te dé)
- Events to listen to:
  - `checkout.session.completed`
  - `customer.subscription.updated`
  - `customer.subscription.deleted`
  - `invoice.payment_failed`

Tras crear, copia el **Signing secret** (algo como `whsec_...`).

### Paso A4 — Pasarme las claves

Crea un mensaje en `MESSAGES.md` o un Issue en GitHub con:

```
STRIPE_SECRET_KEY=sk_test_XXXXX
STRIPE_WEBHOOK_SECRET=whsec_XXXXX
STRIPE_PRICE_ESSENTIAL_MONTHLY=price_XXX
STRIPE_PRICE_ESSENTIAL_ANNUAL=price_XXX
STRIPE_PRICE_PRO_MONTHLY=price_XXX
STRIPE_PRICE_PRO_ANNUAL=price_XXX
STRIPE_PRICE_MAX_MONTHLY=price_XXX
STRIPE_PRICE_MAX_ANNUAL=price_XXX
```

### Lo que yo haré cuando me pases las claves (1.5 días)

Ver `STRIPE_PLAN.md` para el detalle. Resumen:

1. Schema: añadir campos a Tenant (`stripeCustomerId`, etc.) + tabla `StripeEvent`.
2. Backend: endpoint `POST /v1/checkout/session` + handler de los 4 webhooks con verificación de firma + Customer Portal.
3. Frontend: `WaitlistModal` se sustituye por `CheckoutButton` cuando STRIPE_SECRET_KEY existe. `RequireFeature` component para feature gating.
4. Tests integration en modo test con tarjeta `4242 4242 4242 4242`.
5. Smoke test + switch a live cuando completes KYC.

---

## B) Activar Verifactu real (envío SOAP a AEAT)

**Tiempo tuyo: ~1-2 días de gestión + ~10 min de configuración**

**Para qué sirve**: RD 1007/2023. Sin esto, no podemos cobrar a usuarios
reales después de julio 2025 — es bloqueo legal.

### Paso B1 — Obtener certificado FNMT (1-2 días)

1. Ve a https://www.sede.fnmt.gob.es/certificados/persona-fisica/obtener-certificado-software
2. Solicitud online → te dan un **código de solicitud**.
3. Acreditación presencial:
   - Opción A (rápida): cita en Hacienda con DNI. 30 min en oficina.
   - Opción B (online): si tienes DNIe con PIN + lector, lo haces sin moverte.
4. Una vez acreditado (5-15 min después si presencial), te llega un email para **descargar el certificado** en el mismo navegador donde solicitaste.
5. Exporta el certificado a un archivo `.p12` o `.pfx` con contraseña fuerte.

### Paso B2 — Configurar entorno de pruebas AEAT (5 min)

La AEAT tiene un endpoint de pruebas y otro de producción:

- **Test**: `https://prewww1.aeat.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/SistemaFacturacionV1SOAP`
- **Prod**: `https://www1.agenciatributaria.gob.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/SistemaFacturacionV1SOAP`

Empieza por **test** mientras yo implemento.

### Paso B3 — Pasarme certificado + contraseña

NUNCA por GitHub. Opciones:

- **GitHub secret** (recomendado): subes el certificado base64-codeado como secret `VERIFACTU_FNMT_CERT_B64` y la pass como `VERIFACTU_FNMT_PASS`. Sólo lo lee GitHub Actions.
- **Local**: lo metes tú en `server/.env` (que está en .gitignore), y me dices "ya está".

### Lo que yo haré cuando esté listo (1-2 semanas)

Ver PR #46 (`Verifactu skeleton`) que ya tiene el payload XML completo
con 12 tests verde. Lo que queda:

1. Servicio de firma digital del XML con el certificado (3 días).
2. Cliente SOAP que se autentica y envía al WS AEAT (2 días).
3. Queue de reintentos con backoff exponencial — `pg-boss` sobre Postgres existente, sin Redis (3 días).
4. Manejo de respuestas validada / rechazada / pendiente (2 días).
5. UI en cada factura que muestra el estado de la submission (1-2 días).
6. Tests integration con mock del WS AEAT (1 día).

---

## D) Rediseño profundo de la landing

**Tiempo tuyo: ~30 min de decisiones + envío de materiales**

**Para qué sirve**: Adriana (visión usuaria) dice que la landing actual
le echa antes de entrar. Para conversión real con autónomos
tradicionales, necesitamos algo más institucional.

### Paso D1 — Decidir el copy del hero (5 min)

3 opciones (vota una o dame otra):

1. **"Tus 303 cuadrados sin sufrir"** — fiscal directo, Adriana lo aprueba.
2. **"Control de rentabilidad para autónomos"** — actual, neutral.
3. **"La facturación honesta de los autónomos españoles"** — emocional, Diego cree que vende.

### Paso D2 — Foto profesional tuya (15 min)

Una foto:

- De cara, sonrisa moderada (no risa abierta).
- Fondo neutro (pared blanca, café, etc.).
- Buena luz (ventana al lado).
- Formato 800x800px mínimo.

Súbela a `client/public/founder.jpg` (commiteable, no es secret).

### Paso D3 — 3-5 testimonios (10 min)

Aunque sean del entorno cercano (familia que probó Gainora, amigos
freelance), pídeles 2 frases:

```
"Mi 303 antes era un infierno y ahora tarda 5 minutos."
— Carlos M., diseñador freelance

"Por fin sé cuánto vale mi hora de verdad."
— Marta R., consultora SEO
```

Pásamelos en `MESSAGES.md` o GitHub Issue.

### Paso D4 — Decidir el "tipo de landing"

Tres caminos (vota):

1. **Mantener oscura pero suavizada** (PR #50 ya hizo esto, podemos
   ir más allá quitando elementos decorativos).
2. **Tema claro tipo Holded** (1 semana de trabajo, rediseño profundo).
3. **Híbrido**: hero claro con tu foto + secciones inferiores oscuras
   con datos (2-3 días).

### Lo que yo haré cuando me decidas (depende del camino, 2 días a 1 semana)

Sigue el detalle en `DESIGN_AUDIT.md`. Resumen del camino más profundo:

1. Nueva LandingPage con tema elegido.
2. Hero con tu foto + copy elegido.
3. Bloque de testimonios real.
4. /pricing en el nuevo lenguaje visual.
5. Pre-renderizar /, /pricing, /legal con `vite-ssg` para Lighthouse / SEO.
6. Tests visuales con Chromatic free tier.

---

## Resumen para el día a día

Si tienes 30 min libres:

- A1 + A2 (crear cuenta Stripe + productos). Hace falta para todo Stripe.

Si tienes 1 hora:

- A1 + A2 + A3 + A4 (Stripe completo) — y ya puedes desbloquear el
  sprint Stripe de 1.5 días por mi parte.

Si tienes 2 horas y prefieres trabajar en diseño:

- D1 + D2 + D3 + D4 (decidir copy + foto + testimonios + camino).

Si tienes 2 días (gestión presencial):

- B1 + B2 + B3 (certificado FNMT + endpoint test + pasarme).

---

## Mientras tanto, yo seguiré con:

1. ~~Switcher de tenant activo~~ (completa modo asesor).
2. ~~Modelo 100~~ (renta IRPF anual indicativa).
3. Tests integration con supertest.
4. Más pulido transversal (microcopy, validaciones, etc.).

Sigue todos los progresos en `STATUS.md` y `CHANGELOG.md`. Los marco
con ~~tachado~~ cuando los termino.
