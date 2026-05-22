// ============================================================================
// DemoActiveBanner.tsx — Recordatorio permanente cuando hay datos demo
// ============================================================================
// Adriana lo exigió: "necesito un banner permanente arriba mientras tenga
// datos demo cargados, con CTA para limpiar". Sin esto, sólo el badge en
// cada item recuerda al usuario que está en demo, y al cabo de unos
// minutos olvida y se asusta cuando vea cifras "raras" en su dashboard.
//
// El banner:
//   - se renderiza dentro del AppLayout, sólo para OWNER (otros roles no
//     pueden hacer wipe ni configurar datos demo).
//   - llama a `GET /v1/demo/status` en mount y reactiona a la señal
//     `gainora:demo-changed` que emiten otros lugares (SettingsPage tras
//     seed/wipe, OnboardingWizard tras seed inicial).
//   - ofrece dos CTAs: "Ver en Ajustes" (sin compromiso) y "Borrar datos
//     demo" con `useConfirm` para evitar accidentes.
// ============================================================================

import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FlaskConical, Trash2, ExternalLink } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';

interface DemoStatus {
  clients: number;
  projects: number;
  contracts: number;
  fixedCosts: number;
  hasDemo: boolean;
  hasRealData?: boolean;
}

export const DEMO_CHANGED_EVENT = 'gainora:demo-changed';

export default function DemoActiveBanner() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const [status, setStatus] = useState<DemoStatus | null>(null);
  const [wiping, setWiping] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const next = await api.get<DemoStatus>('/v1/demo/status');
      setStatus(next);
    } catch {
      // Silencioso: si falla, no romper el layout. El usuario verá los
      // DemoBadge en cada item — basta para no perderse.
      setStatus(null);
    }
  }, []);

  // Sólo OWNER tiene permiso `tenant:demo`. Para el resto, el banner es
  // ruido (no pueden borrar ni recargar) — se desmonta antes del fetch.
  useEffect(() => {
    if (user?.role !== 'OWNER') return;
    refresh();
    const handler = () => refresh();
    window.addEventListener(DEMO_CHANGED_EVENT, handler);
    return () => window.removeEventListener(DEMO_CHANGED_EVENT, handler);
  }, [user?.role, refresh]);

  if (user?.role !== 'OWNER') return null;
  if (!status?.hasDemo) return null;

  async function handleWipe() {
    if (!status) return;
    const ok = await confirm({
      title: '¿Borrar los datos demo?',
      message: `Vas a borrar ${status.clients} clientes, ${status.projects} proyectos, ${status.contracts} contratos y ${status.fixedCosts} costes fijos marcados como demo, junto con sus horas, gastos, pagos y facturas asociadas.\n\nTus datos reales se quedan intactos.`,
      confirmText: 'Borrar demo',
      variant: 'danger',
    });
    if (!ok) return;
    setWiping(true);
    try {
      const r = await api.delete<{ removed: number }>('/v1/demo/wipe');
      toast('success', `Datos demo borrados (${r.removed} registros).`);
      window.dispatchEvent(new Event(DEMO_CHANGED_EVENT));
    } catch (e: unknown) {
      toast('error', e instanceof Error ? e.message : 'No se pudo borrar la demo');
    } finally {
      setWiping(false);
    }
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="demo-active-banner"
      className="sticky top-0 z-40 flex items-center gap-3 px-4 sm:px-6 py-2.5 border-b backdrop-blur-md"
      style={{
        background: 'rgba(175,82,222,0.12)',
        borderColor: 'rgba(175,82,222,0.30)',
        color: 'var(--color-text)',
      }}
    >
      <span
        className="inline-flex w-7 h-7 rounded-full items-center justify-center shrink-0"
        style={{ background: 'rgba(175,82,222,0.20)' }}
        aria-hidden
      >
        <FlaskConical
          className="w-3.5 h-3.5"
          strokeWidth={2}
          style={{ color: 'var(--color-purple)' }}
        />
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] leading-tight font-semibold truncate">
          Estás explorando con datos de ejemplo
        </p>
        <p className="text-[11.5px] text-[var(--color-text-secondary)] leading-tight mt-0.5 truncate">
          {status.clients} clientes · {status.projects} proyectos · {status.contracts} contratos ·{' '}
          {status.fixedCosts} costes fijos cargados como prueba.
          {status.hasRealData ? ' Conviven con tus datos reales.' : ''}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => navigate('/settings?section=demo')}
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] text-[12px] font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text)] transition-colors"
        >
          Ver en Ajustes <ExternalLink className="w-3 h-3" strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={handleWipe}
          disabled={wiping}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] text-[12px] font-semibold disabled:opacity-50 transition-colors"
          style={{
            background: 'rgba(175,82,222,0.18)',
            color: 'var(--color-purple)',
          }}
        >
          <Trash2 className="w-3 h-3" strokeWidth={2.2} />
          {wiping ? 'Borrando…' : 'Borrar datos demo'}
        </button>
      </div>
    </div>
  );
}
