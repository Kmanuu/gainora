// ============================================================================
// PricingPage.tsx — Página pública /pricing con las 4 tarjetas
// ============================================================================
// Visible sin login (SEO + CTA landing). Si el usuario está logueado,
// la tarjeta correspondiente al plan actual se marca y el CTA "Cambiar"
// abre POST /v1/billing/checkout directamente. Si no, va a /register?plan=X.
// ============================================================================

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import SegmentedControl from '@/components/ui/SegmentedControl';
import Banner from '@/components/ui/Banner';
import { PricingCard } from '@/components/billing/PricingCard';
import {
  startCheckout,
  type BillingInterval,
  getBillingMe,
  type BillingMeResponse,
} from '@/lib/billing';
import { ApiError } from '@/lib/api';
import type { Plan } from '../../../shared/features';

const PLAN_PRICING: Record<
  Plan,
  { name: string; monthlyCents: number; yearlyCents: number; anchorMonthly: number }
> = {
  FREE: { name: 'Free', monthlyCents: 0, yearlyCents: 0, anchorMonthly: 0 },
  ESSENTIAL: { name: 'Essential', monthlyCents: 990, yearlyCents: 790, anchorMonthly: 1990 },
  PRO: { name: 'Pro', monthlyCents: 1990, yearlyCents: 1590, anchorMonthly: 3990 },
  MAX: { name: 'Max', monthlyCents: 4990, yearlyCents: 3990, anchorMonthly: 9990 },
};

const PLAN_FEATURES: Record<Plan, ReadonlyArray<string>> = {
  FREE: [
    '5 facturas/mes y 3 clientes',
    'Modelos 303 y 130',
    'Calendario fiscal AEAT',
    'Calculadora de impuestos',
    'Soporte vía comunidad',
  ],
  ESSENTIAL: [
    'Facturas y clientes ilimitados',
    'Modelos 390, 349, 347, 111, 115, 100',
    'Plantillas PDF personalizables',
    'Facturas recurrentes',
    'Asistente IA — 10 preguntas/mes',
    'Soporte email 48h',
  ],
  PRO: [
    'Todo Essential, sin límites IA',
    'Verifactu real (envío AEAT)',
    'TicketBAI Euskadi',
    'Predicción de cashflow',
    'Score salud del negocio',
    'Conciliación bancaria CSV',
    'Soporte email 24h + chat',
  ],
  MAX: [
    'Todo Pro',
    'Modo asesor hasta 50 clientes',
    'White-label parcial',
    'Storage 100 GB',
    'Sin límite de rate API',
    'Onboarding dedicado',
  ],
};

const ALL_PLANS: ReadonlyArray<Plan> = ['FREE', 'ESSENTIAL', 'PRO', 'MAX'];

export default function PricingPage() {
  const [interval, setInterval] = useState<BillingInterval>('MONTHLY');
  const [loadingPlan, setLoadingPlan] = useState<Plan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [billing, setBilling] = useState<BillingMeResponse | null>(null);
  const { isAuthenticated } = useAuth() as { isAuthenticated: boolean };
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    getBillingMe()
      .then((b) => {
        if (!cancelled) setBilling(b);
      })
      .catch(() => {
        /* silencioso — si falla, mostramos la tabla sin "tu plan" */
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  async function handleChoose(plan: Exclude<Plan, 'FREE'>) {
    if (!isAuthenticated) {
      navigate(`/register?plan=${plan.toLowerCase()}&interval=${interval.toLowerCase()}`);
      return;
    }
    setError(null);
    setLoadingPlan(plan);
    try {
      const { url } = await startCheckout({ plan, interval });
      // eslint-disable-next-line react-hooks/immutability
      window.location.href = url;
    } catch (e) {
      if (e instanceof ApiError && e.status === 503) {
        setError('El servicio de pagos aún no está configurado en este entorno.');
      } else if (e instanceof Error) {
        setError(e.message);
      } else {
        setError('No se pudo iniciar el pago. Inténtalo de nuevo.');
      }
      setLoadingPlan(null);
    }
  }

  const currentPlan = billing?.plan ?? null;

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="max-w-[1200px] mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="text-lg font-semibold text-[var(--color-text)]">
            Gainora
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link
              to="/"
              className="text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
            >
              Inicio
            </Link>
            {isAuthenticated ? (
              <Link to="/dashboard" className="text-[var(--color-blue)] hover:underline">
                Ir al dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
                >
                  Entrar
                </Link>
                <Link
                  to="/register"
                  className="px-3 py-1.5 rounded-lg bg-[var(--color-blue)] text-white hover:bg-[var(--color-blue-hover)]"
                >
                  Empezar gratis
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="max-w-[1200px] mx-auto px-6 py-12">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h1 className="text-4xl font-bold text-[var(--color-text)] mb-3">
            Precios honestos, sin sorpresas
          </h1>
          <p className="text-lg text-[var(--color-text-secondary)]">
            Empieza gratis. Sube de plan solo si te crece el negocio. Cancela cuando quieras desde
            la app.
          </p>
        </div>

        <div className="flex justify-center mb-8">
          <SegmentedControl
            value={interval}
            onChange={(v) => setInterval(v as BillingInterval)}
            options={[
              { value: 'MONTHLY', label: 'Mensual' },
              { value: 'YEARLY', label: 'Anual −20%' },
            ]}
          />
        </div>

        {error && (
          <div className="max-w-2xl mx-auto mb-6">
            <Banner variant="danger">{error}</Banner>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {ALL_PLANS.map((plan) => {
            const cfg = PLAN_PRICING[plan];
            const priceCents = interval === 'YEARLY' ? cfg.yearlyCents : cfg.monthlyCents;
            const isCurrent = currentPlan === plan;
            const isFree = plan === 'FREE';
            const onChoose = isFree
              ? () => {
                  // FREE: simplemente lleva a registro
                  if (!isAuthenticated) navigate('/register');
                }
              : isCurrent
                ? null
                : () => handleChoose(plan as Exclude<Plan, 'FREE'>);
            return (
              <PricingCard
                key={plan}
                plan={plan}
                name={cfg.name}
                priceCents={priceCents}
                anchorCents={cfg.anchorMonthly}
                interval={interval}
                isCurrent={isCurrent}
                highlight={plan === 'PRO' && !isCurrent}
                features={PLAN_FEATURES[plan]}
                onChoose={onChoose}
                loading={loadingPlan === plan}
              />
            );
          })}
        </div>

        <div className="mt-12 text-center text-sm text-[var(--color-text-tertiary)]">
          <p>
            Todos los planes incluyen 14 días de garantía. Pagos procesados por Stripe. Datos
            almacenados en la UE.
          </p>
          <p className="mt-2">
            ¿Necesitas factura empresa? Añadimos tu CIF en el checkout automáticamente. ¿Más de 50
            clientes?{' '}
            <a className="text-[var(--color-blue)] underline" href="mailto:hola@gainora.app">
              Hablemos
            </a>
            .
          </p>
        </div>
      </main>
    </div>
  );
}
