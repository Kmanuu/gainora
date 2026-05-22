// ============================================================================
// AsesorActingBanner.tsx — Recordatorio visible cuando el asesor está
// operando en la cuenta de un cliente.
// ============================================================================

import { useAuth } from '@/context/AuthContext';
import { Users, ArrowLeftCircle } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';

export default function AsesorActingBanner() {
  const { actingAsAsesor, tenant, switchTenant } = useAuth();
  const { toast } = useToast();

  if (!actingAsAsesor) return null;

  async function handleReturn() {
    try {
      await switchTenant(null);
      toast('success', 'Volviste a tu cuenta de asesor.');
      window.location.reload();
    } catch (e: unknown) {
      toast('error', e instanceof Error ? e.message : 'No se pudo volver.');
    }
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="asesor-acting-banner"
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
        <Users className="w-3.5 h-3.5" strokeWidth={2.2} style={{ color: 'var(--color-purple)' }} />
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] leading-tight font-semibold truncate">
          Estás asesorando la cuenta de <strong>{tenant?.name ?? 'tu cliente'}</strong>
        </p>
        <p className="text-[11.5px] text-[var(--color-text-secondary)] leading-tight mt-0.5 truncate">
          Las acciones quedan auditadas como modo asesor.
        </p>
      </div>
      <button
        type="button"
        onClick={handleReturn}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] text-[12px] font-semibold shrink-0"
        style={{
          background: 'rgba(175,82,222,0.18)',
          color: 'var(--color-purple)',
        }}
      >
        <ArrowLeftCircle className="w-3 h-3" strokeWidth={2.2} />
        Volver a mi cuenta
      </button>
    </div>
  );
}
