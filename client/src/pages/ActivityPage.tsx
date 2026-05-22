// ============================================================================
// ActivityPage.tsx — Registro de actividad del tenant (V1.3 UI)
// ============================================================================
// El OWNER ve aquí los últimos cambios (creaciones, ediciones, borrados) que
// han hecho él y su equipo. Útil para:
//   - Auditar al equipo cuando hay varios usuarios en el tenant.
//   - Reconstruir un incidente ("¿quién borró esa factura?").
//   - Demostrar trazabilidad a un cliente que reclame.
//
// Sólo OWNER y SUPERADMIN tienen acceso — los demás reciben 403 del backend.
// ============================================================================

import { useEffect, useState, useCallback } from 'react';
import { Activity, AlertCircle, ChevronDown, Filter, RefreshCw, Loader2 } from 'lucide-react';
import clsx from 'clsx';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/Toast';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';

interface AuditEntry {
  id: string;
  tenantId?: string;
  userId: string | null;
  userName: string | null;
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  path: string;
  statusCode: number;
  durationMs: number;
  ip: string | null;
  resourceId: string | null;
  errorMessage: string | null;
  createdAt: string;
}

interface AuditResponse {
  items: AuditEntry[];
  nextCursor: string | null;
  hasMore: boolean;
}

type MethodFilter = 'ALL' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

const METHOD_LABEL: Record<AuditEntry['method'], { label: string; color: string; bg: string }> = {
  POST: { label: 'Crear', color: '#30D158', bg: 'rgba(48,209,88,0.12)' },
  PATCH: { label: 'Editar', color: '#0A84FF', bg: 'rgba(10,132,255,0.12)' },
  PUT: { label: 'Sustituir', color: '#5E5CE6', bg: 'rgba(94,92,230,0.12)' },
  DELETE: { label: 'Borrar', color: '#FF453A', bg: 'rgba(255,69,58,0.12)' },
};

function formatRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.floor(ms / 60_000);
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `hace ${d} d`;
  return new Date(iso).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

// Mapeo de rutas → descripción humana del recurso.
function humanizePath(path: string): string {
  const segments = path.replace(/^\/api\/v1\//, '').split('/');
  const resource = segments[0] ?? '';
  const sub = segments[2] ?? '';
  const map: Record<string, string> = {
    clients: 'cliente',
    invoices: 'factura',
    projects: 'proyecto',
    contracts: 'contrato',
    'fixed-costs': 'coste fijo',
    'variable-costs': 'gasto',
    'time-entries': 'hora trabajada',
    payments: 'cobro',
    plans: 'plan',
    issues: 'incidencia',
    me: 'mi perfil',
    team: 'equipo',
    demo: 'datos demo',
  };
  const human = map[resource] ?? resource.replace(/-/g, ' ');
  if (sub && sub !== ':id') return `${human} — ${sub}`;
  return human;
}

export default function ActivityPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [methodFilter, setMethodFilter] = useState<MethodFilter>('ALL');
  const [onlyErrors, setOnlyErrors] = useState(false);

  const load = useCallback(
    async (reset = false) => {
      if (reset) setLoading(true);
      else setLoadingMore(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        params.set('limit', '50');
        if (!reset && nextCursor) params.set('cursor', nextCursor);
        if (methodFilter !== 'ALL') params.set('method', methodFilter);
        if (onlyErrors) params.set('onlyErrors', 'true');
        const res = await api.get<AuditResponse>(`/v1/audit-log?${params.toString()}`);
        if (reset) setItems(res.items);
        else setItems((prev) => [...prev, ...res.items]);
        setNextCursor(res.nextCursor);
        setHasMore(res.hasMore);
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'No pudimos cargar la actividad';
        setError(msg);
        toast('error', msg);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [nextCursor, methodFilter, onlyErrors, toast],
  );

  // Recarga al cambiar filtros.
  useEffect(() => {
    setNextCursor(null);
    void load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [methodFilter, onlyErrors]);

  if (user && user.role !== 'OWNER' && user.role !== 'SUPERADMIN') {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-12 max-w-[640px] mx-auto text-center">
        <AlertCircle className="w-10 h-10 mx-auto text-[var(--color-orange)]" strokeWidth={1.5} />
        <h1 className="text-[20px] font-semibold mt-4 text-[var(--color-text)]">
          Sólo el OWNER del tenant ve la actividad
        </h1>
        <p className="text-[14px] text-[var(--color-text-secondary)] mt-2 leading-relaxed">
          Esta sección registra los cambios (creaciones, ediciones, borrados) que han hecho los
          usuarios de tu cuenta. Si necesitas acceso, pídelo al titular de la cuenta.
        </p>
      </div>
    );
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1080px] mx-auto">
      <header className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[11px] bg-[var(--color-blue-subtle)] text-[var(--color-blue)] flex items-center justify-center">
            <Activity className="w-5 h-5" strokeWidth={1.9} />
          </div>
          <div>
            <h1 className="text-[24px] font-semibold text-[var(--color-text)] tracking-[-0.02em]">
              Actividad
            </h1>
            <p className="text-[13px] text-[var(--color-text-secondary)]">
              Quién hizo qué y cuándo en tu cuenta de Gainora
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setNextCursor(null);
            void load(true);
          }}
          icon={<RefreshCw className="w-4 h-4" strokeWidth={2} />}
        >
          Refrescar
        </Button>
      </header>

      {/* Filtros */}
      <Card padding="sm" className="mb-4">
        <div className="flex items-center gap-3 flex-wrap text-[13px]">
          <div className="flex items-center gap-1.5 text-[var(--color-text-secondary)] font-medium">
            <Filter className="w-3.5 h-3.5" strokeWidth={2} /> Filtrar
          </div>
          {(['ALL', 'POST', 'PATCH', 'DELETE'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethodFilter(m)}
              className={clsx(
                'px-2.5 py-1 rounded-[8px] text-[12.5px] font-semibold transition-colors',
                methodFilter === m
                  ? 'bg-[var(--color-blue)] text-white'
                  : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-border)]',
              )}
            >
              {m === 'ALL' ? 'Todo' : METHOD_LABEL[m as AuditEntry['method']].label}
            </button>
          ))}
          <label className="inline-flex items-center gap-1.5 cursor-pointer ml-2">
            <input
              type="checkbox"
              checked={onlyErrors}
              onChange={(e) => setOnlyErrors(e.target.checked)}
              className="w-3.5 h-3.5"
            />
            <span className="text-[12.5px] text-[var(--color-text-secondary)]">Sólo errores</span>
          </label>
        </div>
      </Card>

      {loading ? (
        <Card padding="lg">
          <div className="skeleton h-64 rounded-[12px]" />
        </Card>
      ) : error ? (
        <Card padding="lg" className="text-center py-8">
          <AlertCircle className="w-8 h-8 mx-auto text-[var(--color-red)] mb-3" strokeWidth={1.5} />
          <p className="text-[14px] text-[var(--color-text)]">{error}</p>
        </Card>
      ) : items.length === 0 ? (
        <Card padding="lg" className="text-center py-10">
          <Activity
            className="w-8 h-8 mx-auto text-[var(--color-text-tertiary)] mb-3"
            strokeWidth={1.5}
          />
          <p className="text-[14.5px] font-semibold text-[var(--color-text)]">
            Sin actividad reciente
          </p>
          <p className="text-[13px] text-[var(--color-text-secondary)] mt-1 max-w-[380px] mx-auto">
            Cuando alguien de tu cuenta cree, edite o borre algo, aparecerá aquí.
          </p>
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="divide-y divide-[var(--color-border)]">
            {items.map((entry) => (
              <Entry key={entry.id} entry={entry} />
            ))}
          </div>
          {hasMore && (
            <div className="px-4 py-3 flex justify-center border-t border-[var(--color-border)]">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => load(false)}
                loading={loadingMore}
              >
                {loadingMore ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
                Cargar más
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

function Entry({ entry }: { entry: AuditEntry }) {
  const meta = METHOD_LABEL[entry.method];
  const isError = entry.statusCode >= 400;
  const human = humanizePath(entry.path);

  return (
    <div className="px-4 py-3 flex items-start gap-3">
      <span
        className="inline-flex shrink-0 px-2 py-0.5 rounded-[6px] text-[11px] font-bold uppercase tracking-[0.04em]"
        style={{ background: meta.bg, color: meta.color }}
      >
        {meta.label}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-[13.5px] text-[var(--color-text)] leading-tight">
          <strong>{entry.userName ?? 'Sistema'}</strong>{' '}
          <span className="text-[var(--color-text-secondary)]">{verbFor(entry.method)}</span>{' '}
          {human}
        </p>
        <p className="text-[11.5px] text-[var(--color-text-tertiary)] mt-0.5 tabular-nums">
          {formatRelative(entry.createdAt)} · {entry.durationMs} ms · status {entry.statusCode}
          {isError && entry.errorMessage ? ` · ${entry.errorMessage}` : ''}
        </p>
      </div>
    </div>
  );
}

function verbFor(method: AuditEntry['method']): string {
  if (method === 'POST') return 'creó';
  if (method === 'PATCH') return 'editó';
  if (method === 'PUT') return 'sustituyó';
  return 'borró';
}
