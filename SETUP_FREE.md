# Gainora — Setup operativo 100% gratis

> Filosofía: 0€ presupuesto. Toda la app vive con free tiers. Esta guía
> documenta CADA cuenta que necesitas crear, en qué orden y qué env vars
> pegar. Si alguna pieza no tiene tier gratis viable para beta, está
> marcada con ⚠️ y NO hace falta para arrancar.

**Tiempo total**: ~90 minutos en una tarde.

---

## 0. ¿Qué necesitas ya mismo?

| Pieza                     | ¿Lo necesitas para beta?                        | Coste                                  |
| ------------------------- | ----------------------------------------------- | -------------------------------------- |
| Stripe (modo test)        | Sí, para que el flujo de pago funcione en demo  | **0€** (modo test no cobra nada)       |
| Gemini API key            | Sí, si quieres IA real (si no, modo mock)       | **0€** (15 req/min, 1.500/día)         |
| Resend API key            | Sí, para emails de reset password               | **0€** (3.000 emails/mes)              |
| Sentry DSN                | Recomendado, captura errores en prod            | **0€** (5.000 errors/mes)              |
| Vercel cuenta             | Sí, para deploy                                 | **0€** (Hobby plan)                    |
| Vercel Postgres / Neon    | Sí, base de datos en prod                       | **0€** (Neon: 3 GB)                    |
| Certificado FNMT autónomo | Solo para Verifactu real                        | **0€** (FNMT lo da gratis a autónomos) |
| Dominio `.app` o `.es`    | Opcional para beta (puedes usar `*.vercel.app`) | ~10€/año                               |
| GitHub Actions            | Cron jobs nocturnos (Resend daily/weekly)       | **0€**                                 |
| Cloudflare Email Routing  | Email de empresa `hola@gainora.app`             | **0€**                                 |

⚠️ Stripe modo **producción** (cobrar de verdad) requiere KYC empresa. **No lo
actives hasta tener el primer cliente beta REAL** que te haya pedido pagar.

---

## 1. Stripe (15 min)

**Qué hace en Gainora**: cobra suscripciones Essential/Pro/Max.

1. Registra cuenta en https://dashboard.stripe.com/register con tu email.
2. Sin completar KYC empresa — modo **test** funciona sin eso.
3. En el dashboard, arriba a la izquierda activa el switch **"Test mode"**.
4. **Crea los 6 productos/precios**:
   - Sidebar → Products → "+ Add product".
   - Producto "Gainora Essential":
     - Precio recurring 9,90 € / month → copia el `price_id` (empieza por `price_`).
     - Add another price → 7,90 € / month "Yearly" with billing period = year, precio efectivo 94,80€/año. (O configura "annual" directamente con 95€). Copia el `price_id`.
   - Repite para "Gainora Pro" (19,90 / 15,90) y "Gainora Max" (49,90 / 39,90).
5. **API keys** (sidebar → Developers → API keys):
   - Copia `Secret key` (test): empieza por `sk_test_...`.
6. **Webhook** (sidebar → Developers → Webhooks):
   - Add endpoint → URL: `https://TU-DOMINIO/api/v1/billing/webhook`
     (para localhost, usa `stripe listen --forward-to localhost:3001/api/v1/billing/webhook` via Stripe CLI).
   - Eventos a escuchar: `checkout.session.completed`,
     `customer.subscription.created`, `customer.subscription.updated`,
     `customer.subscription.deleted`, `invoice.payment_failed`.
   - Después de crearlo, copia el `Signing secret`: empieza por `whsec_...`.
7. **Pega las env vars** en tu `.env` del server:
   ```
   STRIPE_SECRET_KEY=sk_test_...
   STRIPE_WEBHOOK_SECRET=whsec_...
   STRIPE_PRICE_ESSENTIAL_MONTHLY=price_...
   STRIPE_PRICE_ESSENTIAL_YEARLY=price_...
   STRIPE_PRICE_PRO_MONTHLY=price_...
   STRIPE_PRICE_PRO_YEARLY=price_...
   STRIPE_PRICE_MAX_MONTHLY=price_...
   STRIPE_PRICE_MAX_YEARLY=price_...
   ```

Tarjeta de prueba (Stripe): **4242 4242 4242 4242**, expiración cualquiera futura, CVC cualquier 3 dígitos.

---

## 2. Gemini (5 min)

**Qué hace en Gainora**: GainoraAI asistente conversacional. Sin clave →
modo mock (responde texto fijo). Con clave → respuestas reales con datos
del tenant.

1. Ve a https://aistudio.google.com/apikey
2. Login con cuenta Google.
3. "Create API key in new project" (o existente).
4. Copia la clave (empieza por `AIza...`).
5. Pega en `.env`:
   ```
   GEMINI_API_KEY=AIza...
   ```

**Cuota gratuita**: 15 requests/minuto, 1.500/día, 1M tokens/mes. Con
nuestro rate-limit interno (`services/llm/rateLimit.ts`) no la pasamos.

---

## 3. Resend (5 min)

**Qué hace**: envía emails de reset password, alertas de presupuesto,
recordatorios cobro. Hoy es mock (logea por consola).

1. Registra en https://resend.com/signup (email + Google OAuth).
2. API Keys → Create API Key → nómbrala "Gainora prod".
3. Copia (empieza por `re_...`).
4. **Dominio de envío** (opcional pero recomendado):
   - Domains → Add Domain → introduce `gainora.app` (o el que tengas).
   - Pega los DNS records (TXT + MX) en tu proveedor de dominio.
   - Verifica → si no quieres registrar dominio aún, puedes usar
     `onboarding@resend.dev` como `from` mientras pruebas.
5. Pega en `.env`:
   ```
   RESEND_API_KEY=re_...
   EMAIL_FROM=Gainora <hola@gainora.app>
   ```
6. Hoy `services/email.ts` es mock. **Para activar Resend real, hay que
   editarlo** (10 líneas) — yo lo hago en cuanto me digas que tienes la
   key. Mientras tanto los emails salen por `console.log`.

**Free tier**: 3.000 emails/mes, 100/día. Más que de sobra para beta.

---

## 4. Sentry (5 min)

**Qué hace**: captura errores no controlados de producción. Sin DSN no
inicializa (cero coste, cero ruido en dev).

1. Registra en https://sentry.io/signup (Google OAuth).
2. Create project → Platform: Node.js → Alert frequency: "Alert me on
   every new issue".
3. Copia el DSN (URL que empieza por `https://....ingest.sentry.io/...`).
4. Pega en `.env`:
   ```
   SENTRY_DSN=https://...@....ingest.sentry.io/...
   ```

**Free tier**: 5k errors + 10k spans + 1k attachments por mes.

---

## 5. Base de datos Postgres en producción (10 min)

**Qué hace**: almacenamiento de tenants, facturas, todo. Hoy usas
Postgres local en Docker (`docker-compose.yml`). Para deploy necesitas
una BD remota.

**Opciones gratis** (elige UNA):

### A. Neon (recomendado, 3GB free)

1. https://neon.tech/sign-up
2. Create project "gainora".
3. Copia el connection string `postgresql://...neon.tech/...`.
4. Pega en `.env` de prod (NO local):
   ```
   DATABASE_URL=postgresql://...neon.tech/neondb?sslmode=require
   ```

### B. Vercel Postgres (también Neon por dentro)

1. En Vercel project → Storage → Create → Postgres.
2. Vercel inyecta `DATABASE_URL` automáticamente.

### C. Supabase (500MB free)

1. https://supabase.com/dashboard/sign-up
2. New project → copia el Connection string (no el de cliente).

### Aplicar migraciones a la BD remota

```bash
cd server
DATABASE_URL="postgresql://..." npx prisma migrate deploy
```

---

## 6. Vercel deploy (15 min)

**Qué hace**: aloja el frontend (Vite) y opcionalmente el backend
(Express en serverless functions).

1. Registra en https://vercel.com/signup con GitHub.
2. Importa el repo `Kmanuu/gainora-app`.
3. **Frontend (client/)**:
   - Framework Preset: Vite
   - Root Directory: `client`
   - Build: `npm run build` → Output: `dist`
   - Environment Variables: `VITE_API_URL=https://gainora-api.fly.dev/api` (o donde despliegues server)
4. **Backend (server/)** — Vercel funciona si lo adaptas a serverless,
   pero **es más sencillo Railway free trial o Fly.io free**.
   - **Fly.io** (free hasta 3 small VMs):
     - `brew install flyctl && fly auth signup`
     - `cd server && fly launch` → sigue el wizard.
     - `fly secrets set DATABASE_URL=... STRIPE_SECRET_KEY=... etc.`
   - O usa **Render free** (https://render.com): web service Node.js,
     conecta el repo, root = `server/`, build = `npm install && npx prisma generate`, start = `node dist/server.js`.
5. **Dominio**: Vercel da `gainora-app.vercel.app` gratis. Para
   `gainora.app` real, compra el dominio en Porkbun (~12€/año) y
   añádelo en Vercel → Domains.

⚠️ Si Render/Fly te quedan apretados, **Railway** sigue dando free $5
de crédito mensual que cubre 24/7 una API pequeña.

---

## 7. Certificado FNMT autónomo (solo Verifactu real, opcional)

**Qué hace**: permite firmar XAdES y enviar facturas reales a AEAT.
Hoy `MockVerifactuProvider` simula ACCEPTED sin firmar nada.

**ESTO ES GRATIS PARA AUTÓNOMOS** (persona física):

1. Ve a https://www.sede.fnmt.gob.es/certificados/persona-fisica
2. Solicita certificado → "Como ciudadano".
3. Verifica presencialmente en oficina autorizada (Hacienda, Ayuntamiento, etc) — 5-10 min.
4. Descarga el certificado en el MISMO ordenador desde donde lo solicitaste.
5. Exporta a `.p12` con passphrase:
   - Chrome → Configuración → Seguridad → Administrar certificados → Exportar → con clave privada → fija una passphrase.
6. Convierte a base64 (Mac/Linux):
   ```
   base64 -i tu-certificado.p12 -o cert.base64
   cat cert.base64 | pbcopy  # Mac
   ```
7. Pega en `.env` de producción:
   ```
   VERIFACTU_CERT_P12_BASE64=<pegas el base64>
   VERIFACTU_CERT_PASSPHRASE=tu_pass_del_p12
   VERIFACTU_ENDPOINT=https://prewww1.aeat.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP
   ```
   (Endpoint de pruebas. Cuando vayas a producción real, cámbialo al de PROD AEAT.)
8. La firma XAdES NO está implementada todavía. Cuando tengas el
   certificado, avísame y completo `RealVerifactuProvider.submit()` con
   `xml-crypto` + `node-forge` en una sesión (~2-3h).

---

## 8. Dominio (opcional, ~10€/año)

Para beta con `*.vercel.app` puedes pasar sin dominio. Si lo quieres:

1. Porkbun.com (más barato y con privacy WHOIS gratis).
2. Busca `gainora.app` (~12€/año) o `gainora.es` (~8€/año).
3. Compra → en Vercel → Settings → Domains → Add Domain.
4. Cambia el nameserver a Vercel desde Porkbun (1 click).

---

## 9. Email de empresa gratis (Cloudflare)

Si quieres `hola@gainora.app` sin pagar Google Workspace (~6€/mes):

1. https://dash.cloudflare.com/ → Add site → introduce `gainora.app`.
2. Migra los nameservers (Porkbun te lo permite).
3. En Cloudflare → Email → Email Routing → habilitar.
4. Crea reglas: `hola@gainora.app` → `manuellagunaprieto74@gmail.com`.

Funciona como forwarding. Para enviar DESDE `hola@gainora.app`,
configura en Gmail "Send mail as" con SMTP de Resend (también gratis).

---

## 10. Cron jobs (resúmenes diario/semanal)

Hoy hay scripts `npm run cron:daily` / `cron:weekly`. Para ejecutarlos
gratis sin servidor 24/7:

1. **GitHub Actions** (gratis con repo privado):
   - `.github/workflows/cron-daily.yml`:
     ```yaml
     on:
       schedule:
         - cron: '0 19 * * *' # 19:00 UTC = 21:00 ES
     jobs:
       daily:
         runs-on: ubuntu-latest
         steps:
           - uses: actions/checkout@v4
           - run: cd server && npm install && npm run cron:daily
             env:
               DATABASE_URL: ${{ secrets.DATABASE_URL }}
               RESEND_API_KEY: ${{ secrets.RESEND_API_KEY }}
     ```
2. Sin coste mientras seas <2.000 minutos/mes de Actions.

---

## Resumen de orden recomendado

1. **Esta tarde** (1h): Gemini + Resend + Sentry + Neon → tienes app
   funcional remota con IA + emails + observabilidad.
2. **Cuando tengas tiempo** (1h): Vercel + Fly/Render → deploy real.
3. **Cuando vayas a vender de verdad** (30 min): Stripe modo live + KYC.
4. **Cuando quieras Verifactu real** (cuando AEAT empiece a exigirlo en
   serio): certificado FNMT + completar firma XAdES.

Si te atascas en cualquier paso, dímelo y lo desbloqueamos en 5 min.
