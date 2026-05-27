// ============================================================================
// PaywallProvider.tsx — escucha eventos 402 y abre el UpgradeModal
// ============================================================================
// api.ts emite `gainora:paywall` cuando un endpoint protegido por
// requireFeature devuelve 402 con código PLAN_UPGRADE_REQUIRED o
// SUBSCRIPTION_INACTIVE. Este provider monta un listener global, lee el
// `requiredPlan` del meta y abre el UpgradeModal con esa sugerencia.
//
// Se monta una sola vez (en AppLayout). Sin React Context — el evento
// global es suficiente.
// ============================================================================

import { useEffect, useState } from 'react';
import { UpgradeModal } from './UpgradeModal';
import { useAuth } from '@/context/AuthContext';
import { useCurrentPlan } from '@/hooks/useFlag';
import type { Plan } from '../../../../shared/features';

interface PaywallEvent {
  code: 'PLAN_UPGRADE_REQUIRED' | 'SUBSCRIPTION_INACTIVE';
  message: string;
  meta?: {
    currentPlan?: Plan;
    requiredPlan?: Plan;
    feature?: string;
  };
}

export function PaywallProvider() {
  const [open, setOpen] = useState(false);
  const [suggested, setSuggested] = useState<Exclude<Plan, 'FREE'> | undefined>(undefined);
  const { isAuthenticated } = useAuth() as { isAuthenticated: boolean };
  const currentPlan = useCurrentPlan();

  useEffect(() => {
    function onPaywall(e: Event) {
      const detail = (e as CustomEvent<PaywallEvent>).detail;
      const required = detail.meta?.requiredPlan;
      if (required && required !== 'FREE') {
        setSuggested(required as Exclude<Plan, 'FREE'>);
      } else {
        setSuggested(undefined);
      }
      setOpen(true);
    }
    window.addEventListener('gainora:paywall', onPaywall);
    return () => window.removeEventListener('gainora:paywall', onPaywall);
  }, []);

  // Si el usuario no está autenticado (raro pero defensivo), no abrimos el
  // modal. Se mostrará en cuanto haga login y caiga otro 402.
  if (!isAuthenticated) return null;

  return (
    <UpgradeModal
      open={open}
      onClose={() => setOpen(false)}
      currentPlan={currentPlan}
      suggestedPlan={suggested}
    />
  );
}
