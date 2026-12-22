import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { demoGuard } from './middleware/demoGuard.js';
import { healthHandler, livenessHandler } from './lib/health.js';
import { initSentry } from './lib/sentry.js';
import { apiLimiter, tenantWriteLimiter } from './middleware/rateLimit.js';
import authRoutes from './routes/auth.routes.js';
import fixedCostRoutes from './routes/fixedCost.routes.js';
import projectRoutes from './routes/project.routes.js';
import timeEntryRoutes from './routes/timeEntry.routes.js';
import varCostRoutes from './routes/varCost.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import meRoutes from './routes/me.routes.js';
import clientRoutes from './routes/client.routes.js';
import contractRoutes from './routes/contract.routes.js';
import issueRoutes from './routes/issue.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import planRoutes from './routes/plan.routes.js';
import invoiceRoutes from './routes/invoice.routes.js';
import demoRoutes from './routes/demo.routes.js';
import adminRoutes from './routes/admin.routes.js';
import teamRoutes from './routes/team.routes.js';
import viesRoutes from './routes/vies.routes.js';
import fiscalCalendarRoutes from './routes/fiscalCalendar.routes.js';
import assistantRoutes from './routes/assistant.routes.js';
import billingRoutes from './routes/billing.routes.js';
import verifactuRoutes from './routes/verifactu.routes.js';
import { postStripeWebhook } from './controllers/billing.controller.js';
import { startRollPaymentsCron } from './jobs/rollPaymentsCron.js';
import { startIdempotencyCleanupCron } from './jobs/idempotencyCleanupCron.js';

// V1.7 — Sentry observability. No hace nada si SENTRY_DSN no está en env.
initSentry();

const app = express();

// `trust proxy` necesario para que rateLimit lea la IP real detrás de proxies
// (Vercel/Railway/Nginx). Confiamos en 1 proxy por defecto — el load balancer.
app.set('trust proxy', 1);

app.use(helmet());
const allowedOrigins = [env.CLIENT_URL, env.CLIENT_URL_PROD].filter(Boolean) as string[];
app.use(cors({ origin: allowedOrigins }));

// Webhook Stripe necesita body crudo para validar firma. Va ANTES de
// express.json() y se monta como ruta única con express.raw().
app.post(
  '/api/v1/billing/webhook',
  express.raw({ type: 'application/json', limit: '1mb' }),
  postStripeWebhook,
);

app.use(express.json());

// V0.6 — Rate limit por usuario autenticado en TODA la API. Endpoints
// específicos (login/signup/recovery) usan limiters más estrictos.
app.use('/api/v1', apiLimiter);
// PLAN_MARATON ola 1 — tenantWriteLimiter complementa el apiLimiter para
// poner tope por tenant en escrituras. Aplica después del auth middleware
// vía req.user.tenantId, así que el orden importa: este limiter se
// engancha aquí pero `skip()` ignora requests sin tenantId.
app.use('/api/v1', tenantWriteLimiter);
// La cuenta demo pública no puede borrar ni cambiar credenciales.
app.use('/api/v1', demoGuard);

// --- Rutas ---
app.use('/api/auth', authRoutes);
app.use('/api/v1/fixed-costs', fixedCostRoutes);
app.use('/api/v1/projects', projectRoutes);
app.use('/api/v1/time-entries', timeEntryRoutes);
app.use('/api/v1/variable-costs', varCostRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/me', meRoutes);
app.use('/api/v1/clients', clientRoutes);
app.use('/api/v1/contracts', contractRoutes);
app.use('/api/v1/issues', issueRoutes);
app.use('/api/v1/payments', paymentRoutes);
app.use('/api/v1/plans', planRoutes);
app.use('/api/v1/invoices', invoiceRoutes);
app.use('/api/v1/demo', demoRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/team', teamRoutes);
app.use('/api/v1/vies', viesRoutes);
app.use('/api/v1/fiscal-calendar', fiscalCalendarRoutes);
app.use('/api/v1/assistant', assistantRoutes);
app.use('/api/v1/billing', billingRoutes);
app.use('/api/v1/verifactu', verifactuRoutes);

// V0.5 — Healthcheck: /api/health revisa DB + migrations (503 si algo falla).
// /api/health/live es liveness simple (siempre 200 si el proceso responde).
app.get('/api/health', healthHandler);
app.get('/api/health/live', livenessHandler);

app.use(errorHandler);

app.listen(env.PORT, '0.0.0.0', () => {
  console.log(`Gainora API running on http://0.0.0.0:${env.PORT}`);
  startRollPaymentsCron();
  startIdempotencyCleanupCron();
});
