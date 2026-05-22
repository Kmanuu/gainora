// ============================================================================
// AsesorTenantSwitcher.tsx — Combo box en header para asesores B2B2C
// ============================================================================
// Visible sólo si user.role === 'ASESOR'. Permite cambiar el tenant activo
// sin re-login: GET /v1/asesor/clients → click → POST /v1/asesor/switch-tenant
// → AuthContext actualiza JWT + tenant en localStorage → recargamos la UI.
// ============================================================================

import { useEffect, useState, useRef, useCallback } from 'react';
import { Users, ChevronDown, ArrowLeftCircle, Check, Loader2 } from 'lucide-react';
import clsx from 'clsx';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/Toast';

interface AccessibleClient {
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  acceptedAt: string | null;
  isPending: boolean;
  permissions: string[];
}

export default function AsesorTenantSwitcher() {
  const { user, tenant, actingAsAsesor, switchTenant } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [clients, setClients] = useState<AccessibleClient[]>([]);
  const [loading, setLoading] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ clients: AccessibleClient[] }>('/v1/asesor/clients');
      // Mostramos sólo los aceptados — los pending no permiten switch.
      setClients(res.clients.filter((c) => !c.isPending));
    } catch {
      // Silencioso: si falla, sólo no mostramos clientes.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open && user?.role === 'ASESOR') void load();
  }, [open, user?.role, load]);

  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  if (!user || user.role !== 'ASESOR') return null;

  async function handleSwitch(tenantId: string | null, name?: string) {
    setSwitching(tenantId ?? 'self');
    try {
      await switchTenant(tenantId);
      toast(
        'success',
        tenantId
          ? `Ahora estás viendo la cuenta de ${name ?? 'tu cliente'}.`
          : 'Volviste a tu cuenta de asesor.',
      );
      setOpen(false);
      // Forzamos reload para que TODA la app refresque con el nuevo contexto.
      // Sin esto, queries cacheadas en React state seguirían apuntando al
      // tenant viejo.
      window.location.reload();
    } catch (e: unknown) {
      toast('error', e instanceof Error ? e.message : 'No se pudo cambiar de tenant.');
    } finally {
      setSwitching(null);
    }
  }

  return (
    <div ref={dropdownRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={clsx(
          'inline-flex items-center gap-2 px-3 py-1.5 rounded-[10px] text-[12.5px] font-semibold transition-colors',
          actingAsAsesor
            ? 'bg-[var(--color-purple-subtle)] text-[var(--color-purple)]'
            : 'bg-[var(--color-blue-subtle)] text-[var(--color-blue)] hover:bg-[var(--color-blue-subtle-hover)]',
        )}
      >
        <Users className="w-3.5 h-3.5" strokeWidth={2.2} />
        <span className="max-w-[160px] truncate">
          {actingAsAsesor ? `Asesorando: ${tenant?.name ?? 'cliente'}` : 'Mis clientes'}
        </span>
        <ChevronDown className="w-3 h-3" strokeWidth={2.2} />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute right-0 mt-2 w-72 max-h-[420px] overflow-y-auto rounded-[12px] border border-[var(--color-border-medium)] bg-[var(--color-surface)] shadow-[var(--shadow-floating)] z-40"
        >
          {actingAsAsesor && (
            <button
              type="button"
              onClick={() => handleSwitch(null)}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[12.5px] font-semibold border-b border-[var(--color-border)] hover:bg-[var(--color-surface-alt)] text-left"
            >
              <ArrowLeftCircle
                className="w-4 h-4 shrink-0 text-[var(--color-blue)]"
                strokeWidth={2.2}
              />
              <span>Volver a mi cuenta de asesor</span>
              {switching === 'self' && (
                <Loader2 className="w-3.5 h-3.5 animate-spin ml-auto" strokeWidth={2.2} />
              )}
            </button>
          )}

          <div className="px-3 py-2 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--color-text-tertiary)]">
            Clientes activos
          </div>

          {loading ? (
            <div className="px-3 py-3 text-[12.5px] text-[var(--color-text-tertiary)] flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2.2} />
              Cargando…
            </div>
          ) : clients.length === 0 ? (
            <div className="px-3 py-4 text-[12.5px] text-[var(--color-text-tertiary)] leading-relaxed">
              Aún no tienes clientes que hayan aceptado tu invitación. Invita a uno desde{' '}
              <a href="/asesor" className="text-[var(--color-blue)] font-semibold">
                /asesor
              </a>
              .
            </div>
          ) : (
            <ul>
              {clients.map((c) => {
                const isCurrent = actingAsAsesor && tenant?.id === c.tenantId;
                return (
                  <li key={c.tenantId}>
                    <button
                      type="button"
                      onClick={() => !isCurrent && handleSwitch(c.tenantId, c.tenantName)}
                      disabled={isCurrent}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left text-[13px] hover:bg-[var(--color-surface-alt)] disabled:opacity-60 disabled:cursor-default"
                    >
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                        style={{
                          background: isCurrent
                            ? 'var(--color-purple-subtle)'
                            : 'var(--color-blue-subtle)',
                          color: isCurrent ? 'var(--color-purple)' : 'var(--color-blue)',
                        }}
                      >
                        <Users className="w-3.5 h-3.5" strokeWidth={2.2} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-[var(--color-text)] truncate">
                          {c.tenantName}
                        </p>
                        <p className="text-[10.5px] text-[var(--color-text-tertiary)] truncate">
                          {c.tenantSlug}
                        </p>
                      </div>
                      {isCurrent && (
                        <Check
                          className="w-4 h-4 shrink-0 text-[var(--color-purple)]"
                          strokeWidth={2.4}
                        />
                      )}
                      {switching === c.tenantId && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" strokeWidth={2.2} />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
