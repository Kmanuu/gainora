# Plan de integración de Stripe — Gainora

> Documento preparatorio para cuando Manuel tenga cuenta Stripe activa.
> Sin código aún. Toda esta PR es planificación — cuando llegue el
> momento, se ejecuta lo aquí escrito.

## Por qué Stripe (Diego)

Tras esta sesión, Gainora tiene:

- Página /pricing pública con 4 planes (Free, Essential 9,90€, Pro 19,90€, Max 49,90€).
- WaitlistModal que recoge emails de interesados en planes pagados.
- Email automático de bienvenida vía Resend.

**El paso siguiente que separa "app vendible" de "app con ingresos" es:
sustituir el WaitlistModal por un Checkout real para los planes pagados.**

Stripe es la opción dominante para SaaS español:

1. **Onboarding rápido**: cuenta + KYC ligero en ~15 min, sandbox inmediato.
2. **Subscriptions nativas** con prorrateo, upgrade/downgrade, cancellation.
3. **Customer Portal hospedado** — el usuario gestiona su propia
   subscripción sin que tengamos que construir nada de eso.
4. **Webhooks firmados** — la verdad de cobros viene del webhook, no del
   redirect. Marcus aprobado.
5. **3D Secure / SCA gestionado** — cumplimiento PSD2 sin tocar nada.
6. **Comisiones aceptables**: 1.5% + 0.25€ por tarjeta europea.

## Productos y precios — espejo de project_pricing.md

| Plan      | Stripe Product   | Precio mensual | Precio anual |
| --------- | ---------------- | -------------- | ------------ |
| Essential | `prod_essential` | 9,90€          | 95€/año      |
| Pro       | `prod_pro`       | 19,90€         | 190€/año     |
| Max       | `prod_max`       | 49,90€         | 480€/año     |

Los IDs los asigna Stripe al crear los productos. Los guardamos en
`server/src/config/stripe.ts` (sólo IDs públicos, no secret keys).

## Flujo de checkout

```
User en /pricing → click "Empezar con Pro"
  ↓
POST /v1/checkout/session  { plan: 'pro', cycle: 'monthly', email?: string }
  → backend crea Stripe Checkout Session
  → devuelve { url: 'https://checkout.stripe.com/...' }
  ↓
Frontend redirect a url
  ↓
Usuario completa pago en Stripe
  ↓
Stripe redirige a /onboarding?session_id=cs_xxx (success_url)
  o /pricing?status=cancelled (cancel_url)
  ↓
Webhook checkout.session.completed →
  backend crea/actualiza Tenant + Subscription
```

## Webhooks que necesitamos

1. **`checkout.session.completed`** — el usuario pagó. Crear/actualizar
   `tenant.plan` y la fecha de fin de periodo.
2. **`customer.subscription.updated`** — cambio de plan, upgrade,
   downgrade, prorrateo. Actualizar `tenant.plan`.
3. **`customer.subscription.deleted`** — cancelación. Marcar tenant
   `plan: 'CANCELLED'`.
4. **`invoice.payment_failed`** — pago rechazado. Notificar al usuario
   por email + degradar a Free tras N reintentos.

### Webhook signing — OBLIGATORIO

Stripe firma cada webhook con HMAC. `Stripe-Signature` se verifica con
`stripe.webhooks.constructEvent`. **Sin esto, cualquiera puede llamar
al endpoint y darse Pro gratis.**

## Customer Portal

Stripe ofrece un portal donde el usuario puede:

- Cambiar plan, cancelar, actualizar tarjeta, descargar facturas Stripe.

Cero código nuestro — sólo redirect a la URL que devuelve
`stripe.billingPortal.sessions.create`. Botón en SettingsPage:
"Gestionar mi suscripción".

## Schema adicional

Añadir a `Tenant`:

- `stripeCustomerId String? @unique`
- `stripeSubscriptionId String? @unique`
- `subscriptionStatus String?` (active / past_due / canceled / trialing)
- `currentPeriodEnd DateTime?`
- `subscriptionCancelAt DateTime?`

Tabla nueva `StripeEvent` para idempotencia de webhooks:

- `id String @id` (el `event.id` de Stripe, no UUID)
- `type String`
- `processedAt DateTime @default(now())`
- `payload Json`

Si un evento ya está en la tabla, 200 sin procesar. Stripe reintenta.

## Feature gating

```ts
// server/src/middleware/featureGate.ts (pseudo)
function requireFeature(featureKey: string) {
  return (req, res, next) => {
    const plan = req.user.tenantPlan;
    if (!PLAN_FEATURES[plan].includes(featureKey)) {
      throw new AppError(402, `Función requiere plan ${minPlanFor(featureKey)}.`);
    }
    next();
  };
}
```

Aplicado a:

- `POST /v1/clients` → Free max 3.
- `POST /v1/invoices` → Free max 5/mes.
- `POST /v1/ai/ask` → Essential 10/mes, Pro/Max ilimitado.
- `POST /v1/snap-expense` → Pro/Max.
- Verifactu real envío → Pro/Max.

Frontend complementa con `<RequireFeature feature="ai">` que muestra
upsell en lugar de error.

## Trials

Recomendación: **14 días de prueba Pro automáticos al apuntarse a Pro,
sin tarjeta**. Sigue patrón Notion/Linear/Vercel. Al día 14, downgrade
a Free si no metió tarjeta.

## Modo test → modo live

1. **Sprint 1 (1-2 días)**: implementar contra modo test. Tarjeta de
   prueba `4242 4242 4242 4242`.
2. **Sprint 2 (medio día)**: KYC + cuenta bancaria. Switch a live.
   Smoke test con pago real.

## Coste de implementar

- Backend (Checkout + 4 webhooks + Portal + idempotencia + tests): ~6h.
- Frontend (PricingPage + SettingsPage + RequireFeature + upsell): ~4h.
- Tests + smoke en test mode: ~2h.

**Total: 1.5 días** de trabajo cuando Manuel tenga cuenta.

## Lo que NO incluye este plan

- **Apple/Google Pay**: Stripe lo soporta automáticamente con Checkout.
- **Reembolsos**: vía Stripe Dashboard inicialmente.
- **Cupones de descuento**: activable en Checkout sin código nuestro.
- **Stripe Tax (0.5% extra)**: NO lo activamos — Gainora emite la
  factura del SaaS desde su propio motor (es una app fiscal, coherente).

## Decisiones pendientes de Manuel

1. **¿Trial automático Pro 14 días sin tarjeta?** Recomendado: sí.
2. **¿Apple/Google Pay activos?** Recomendado: sí (cero coste extra).
3. **¿Reembolso prorrateado o acceso hasta fin de periodo?** Recomendado: hasta fin de periodo.
4. **¿Stripe Tax o emisión propia?** Recomendado: emisión propia.

## Cuando Manuel diga "vamos con Stripe"

1. **Crear cuenta Stripe** (15 min): activar empresa, IBAN, KYC.
2. **Crear productos test** (10 min): seguir tabla de arriba.
3. **Configurar webhook URL test** apuntando a `https://<tunel>/api/webhooks/stripe`.
4. **Claude implementa** backend + frontend + tests (1.5 días).
5. **Smoke test en test mode** con `4242 4242 4242 4242`.
6. **Switch a live** + smoke test con tarjeta real.
7. **Anunciar a la waitlist** vía email Resend bulk: "ya puedes pagar Pro".

## Las 5 visiones aprueban

- **Diego**: _"Es lo que separa Gainora de freemium sin monetización.
  Trial sin tarjeta convierte mejor. Sin objeciones."_
- **Marcus**: _"Webhook firmado + tabla StripeEvent para idempotencia.
  Sin estos dos, agujero de seguridad y bug clásico de doble proceso.
  Sin objeciones al plan."_
- **Elena**: _"Mientras la factura del SaaS la emita Gainora (no Stripe),
  el IVA se gestiona desde aquí. Coherente."_
- **Apple**: _"Feature gate como middleware + componente, no duplicar
  lógica. Schema con tipos discriminantes."_
- **Adriana**: _"Cancelar en 1 click sin llamar a nadie — Stripe Customer
  Portal resuelve. Bien."_
