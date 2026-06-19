// ============================================================================
// UpgradeModal.tsx — Modal con las 4 tarjetas de plan + toggle mensual/anual
// ============================================================================
// Llama POST /v1/billing/checkout cuando el usuario elige un plan ≠ FREE y
// redirige a la URL de Stripe Checkout. Si la API responde 503 (Stripe no
// configurado en este entorno), mostramos un mensaje claro sin crashear.
// ============================================================================

import { useState } from 'react';
import Modal from '../ui/Modal';
import SegmentedControl from '../ui/SegmentedControl';
import Banner from '../ui/Banner';
import { PricingCard } from './PricingCard';
import { startCheckout, type BillingInterval } from '../../lib/billing';
import { ApiError } from '../../lib/api';
import type { Plan } from '../../../../shared/features';

interface UpgradeModalProps {
  open: boolean;
  onClose: () => void;
  currentPlan: Plan;
  /// Plan que motiva la apertura del modal (ej: usuario hizo click en
  /// "upgrade para usar Verifactu"). Marca esa tarjeta como recomendada.
  suggestedPlan?: Exclude<Plan, 'FREE'>;
}

// Feature highlights por plan. Lista corta — 5 puntos para no saturar.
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
    'Facturas recurrentes + recordatorios',
    'Asistente IA — 10 preguntas/mes',
    'Soporte email en 48h',
  ],
  PRO: [
    'Todo lo de Essential, sin límites IA',
    'Verifactu real (envío AEAT)',
    'TicketBAI Euskadi',
    'Predicción cashflow + oportunidades fiscales',
    'Score salud negocio',
    'Conciliación bancaria CSV',
    'Soporte email 24h + chat',
  ],
  MAX: [
    'Todo lo de Pro',
    'Modo asesor hasta 50 clientes',
    'White-label parcial',
    'Storage 100 GB',
    'Sin límite de rate API',
    'Onboarding dedicado',
  ],
};

const PLAN_PRICING: Record<
  Plan,
  { name: string; monthlyCents: number; yearlyCents: number; anchorMonthly: number }
> = {
  FREE: { name: 'Free', monthlyCents: 0, yearlyCents: 0, anchorMonthly: 0 },
  ESSENTIAL: { name: 'Essential', monthlyCents: 990, yearlyCents: 790, anchorMonthly: 1990 },
  PRO: { name: 'Pro', monthlyCents: 1990, yearlyCents: 1590, anchorMonthly: 3990 },
  MAX: { name: 'Max', monthlyCents: 4990, yearlyCents: 3990, anchorMonthly: 9990 },
};

const ALL_PLANS: ReadonlyArray<Plan> = ['FREE', 'ESSENTIAL', 'PRO', 'MAX'];

export function UpgradeModal({ open, onClose, currentPlan, suggestedPlan }: UpgradeModalProps) {
  const [interval, setInterval] = useState<BillingInterval>('MONTHLY');
  const [loadingPlan, setLoadingPlan] = useState<Plan | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleChoose(plan: Exclude<Plan, 'FREE'>) {
    setError(null);
    setLoadingPlan(plan);
    try {
      const { url } = await startCheckout({ plan, interval });
      // eslint-disable-next-line react-hooks/immutability
      window.location.href = url;
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.status === 503) {
          setError('El servicio de pagos aún no está configurado en este entorno.');
        } else {
          setError(e.message);
        }
      } else {
        setError('No se pudo iniciar el pago. Inténtalo de nuevo.');
      }
      setLoadingPlan(null);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Elige tu plan" width="lg">
      <div className="space-y-4">
        <div className="flex justify-center">
          <SegmentedControl
            value={interval}
            onChange={(v) => setInterval(v as BillingInterval)}
            options={[
              { value: 'MONTHLY', label: 'Mensual' },
              { value: 'YEARLY', label: 'Anual −20%' },
            ]}
          />
        </div>

        {error && <Banner variant="danger">{error}</Banner>}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {ALL_PLANS.map((plan) => {
            const cfg = PLAN_PRICING[plan];
            const priceCents = interval === 'YEARLY' ? cfg.yearlyCents : cfg.monthlyCents;
            const isCurrent = plan === currentPlan;
            const isFree = plan === 'FREE';
            const onChoose =
              isFree || isCurrent ? null : () => handleChoose(plan as Exclude<Plan, 'FREE'>);
            return (
              <PricingCard
                key={plan}
                plan={plan}
                name={cfg.name}
                priceCents={priceCents}
                anchorCents={cfg.anchorMonthly}
                interval={interval}
                isCurrent={isCurrent}
                highlight={
                  suggestedPlan === plan ||
                  (suggestedPlan === undefined && plan === 'PRO' && !isCurrent)
                }
                features={PLAN_FEATURES[plan]}
                onChoose={onChoose}
                loading={loadingPlan === plan}
              />
            );
          })}
        </div>

        <p className="text-xs text-[var(--color-text-tertiary)] text-center pt-2">
          Cancela en cualquier momento desde la app. Pago seguro vía Stripe.
        </p>
      </div>
    </Modal>
  );
}
