// ============================================================================
// SubscriptionBlock.tsx — Bloque "Suscripción" para SettingsPage
// ============================================================================
// Muestra el plan actual del tenant, estado, renewal date y dos CTAs:
//   - "Cambiar plan" abre UpgradeModal
//   - "Gestionar pago" abre Stripe Customer Portal
// Si el plan está en PAST_DUE / CANCELED / PAUSED, muestra Banner de aviso.
// ============================================================================

import { useEffect, useState } from 'react';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Banner from '../ui/Banner';
import Pill from '../ui/Pill';
import { UpgradeModal } from './UpgradeModal';
import { getBillingMe, openPortal, type BillingMeResponse } from '../../lib/billing';
import { ApiError } from '../../lib/api';

const PLAN_NAMES: Record<string, string> = {
  FREE: 'Free',
  ESSENTIAL: 'Essential',
  PRO: 'Pro',
  MAX: 'Max',
};

const STATUS_LABEL: Record<string, string> = {
  TRIALING: 'En prueba',
  ACTIVE: 'Activo',
  PAST_DUE: 'Pago pendiente',
  CANCELED: 'Cancelado',
  INCOMPLETE: 'Incompleto',
  PAUSED: 'Pausado',
};

export function SubscriptionBlock() {
  const [billing, setBilling] = useState<BillingMeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openUpgrade, setOpenUpgrade] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const data = await getBillingMe();
        if (!cancelled) setBilling(data);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Error cargando suscripción');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handlePortal() {
    setPortalLoading(true);
    try {
      const { url } = await openPortal();
      window.location.href = url;
    } catch (e) {
      if (e instanceof ApiError && e.status === 503) {
        setError('El servicio de pagos no está configurado en este entorno.');
      } else if (e instanceof ApiError && e.status === 409) {
        setError('Aún no eres cliente de Stripe — elige un plan primero.');
      } else if (e instanceof Error) {
        setError(e.message);
      }
      setPortalLoading(false);
    }
  }

  if (loading) {
    return (
      <Card padding="md">
        <div className="text-sm text-[var(--color-text-secondary)]">Cargando suscripción…</div>
      </Card>
    );
  }

  if (!billing) {
    return (
      <Card padding="md">
        <Banner variant="danger">{error ?? 'No se pudo cargar la suscripción.'}</Banner>
      </Card>
    );
  }

  const planName = PLAN_NAMES[billing.plan] ?? billing.plan;
  const statusLabel = STATUS_LABEL[billing.status] ?? billing.status;
  const renewalDate = billing.currentPeriodEnd
    ? new Date(billing.currentPeriodEnd).toLocaleDateString('es-ES', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null;

  const needsAttention =
    billing.status === 'PAST_DUE' ||
    billing.status === 'CANCELED' ||
    billing.status === 'INCOMPLETE';

  return (
    <Card padding="md">
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h3 className="text-base font-semibold text-[var(--color-text)]">Suscripción</h3>
            <p className="text-sm text-[var(--color-text-secondary)] mt-0.5">
              Plan actual y método de pago.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="primary" onClick={() => setOpenUpgrade(true)}>
              {billing.plan === 'FREE' ? 'Elegir plan' : 'Cambiar plan'}
            </Button>
            {billing.hasStripeCustomer && (
              <Button variant="secondary" onClick={handlePortal} loading={portalLoading}>
                Gestionar pago
              </Button>
            )}
          </div>
        </div>

        {needsAttention && (
          <Banner
            variant={billing.status === 'PAST_DUE' ? 'warning' : 'danger'}
            title={
              billing.status === 'PAST_DUE'
                ? 'Pago pendiente'
                : billing.status === 'CANCELED'
                  ? 'Suscripción cancelada'
                  : 'Pago incompleto'
            }
          >
            {billing.status === 'PAST_DUE'
              ? 'Stripe intentará cobrar de nuevo automáticamente. Actualiza el método de pago si el problema persiste.'
              : billing.status === 'CANCELED'
                ? 'Tu suscripción está cancelada. Has vuelto al plan Free.'
                : 'El pago no se completó. Vuelve a intentarlo para activar tu plan.'}
          </Banner>
        )}

        {error && <Banner variant="danger">{error}</Banner>}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-1">
          <Field label="Plan" value={planName} pill="blue" />
          <Field
            label="Estado"
            value={statusLabel}
            pill={billing.status === 'ACTIVE' || billing.status === 'TRIALING' ? 'green' : 'orange'}
          />
          <Field label="Facturación" value={billing.interval === 'YEARLY' ? 'Anual' : 'Mensual'} />
          <Field
            label={billing.cancelAtPeriodEnd ? 'Termina el' : 'Renueva el'}
            value={renewalDate ?? '—'}
          />
        </div>

        <p className="text-xs text-[var(--color-text-tertiary)]">
          Cancela en cualquier momento. Pagos seguros vía Stripe (no almacenamos tus datos de
          tarjeta).
        </p>
      </div>

      <UpgradeModal
        open={openUpgrade}
        onClose={() => setOpenUpgrade(false)}
        currentPlan={billing.plan}
      />
    </Card>
  );
}

function Field({
  label,
  value,
  pill,
}: {
  label: string;
  value: string;
  pill?: 'blue' | 'green' | 'orange' | 'gray';
}) {
  return (
    <div>
      <div className="text-xs text-[var(--color-text-tertiary)] uppercase tracking-wide">
        {label}
      </div>
      <div className="mt-1">
        {pill ? (
          <Pill tone={pill}>{value}</Pill>
        ) : (
          <span className="text-sm font-medium">{value}</span>
        )}
      </div>
    </div>
  );
}
