import { useMemo, useState } from 'react';
import LabPageShell from './LabPageShell';
import { detectInactivity, type ActivitySource } from '@/lib/insights/inactivityDetector';
import Pill from '@/components/ui/Pill';
import NumberInput from '@/components/ui/NumberInput';
import { AlertCircle, AlertTriangle, Info } from 'lucide-react';

const SOURCES: ActivitySource[] = [
  { id: 'c1', name: 'Acme S.L.', lastActivityDate: '2026-05-15', kind: 'CLIENT' },
  { id: 'c2', name: 'Tech Innovate', lastActivityDate: '2026-04-10', kind: 'CLIENT' },
  { id: 'c3', name: 'StartUp XYZ', lastActivityDate: '2026-02-20', kind: 'CLIENT' },
  { id: 'c4', name: 'Lead sin facturar', lastActivityDate: null, kind: 'CLIENT' },
  { id: 'p1', name: 'Web rediseño', lastActivityDate: '2026-05-20', kind: 'PROJECT' },
  { id: 'p2', name: 'App móvil MVP', lastActivityDate: '2026-04-05', kind: 'PROJECT' },
  {
    id: 'p3',
    name: 'Auditoría seguridad antigua',
    lastActivityDate: '2025-12-01',
    kind: 'PROJECT',
  },
];

export default function InactivityLabPage() {
  const today = new Date().toISOString().slice(0, 10);
  const [warningDays, setWarningDays] = useState(30);
  const [dangerDays, setDangerDays] = useState(90);

  const alerts = useMemo(
    () => detectInactivity({ today, sources: SOURCES, warningDays, dangerDays }),
    [today, warningDays, dangerDays],
  );

  return (
    <LabPageShell
      title="Detector de inactividad"
      category="Insights"
      description="Identifica clientes y proyectos sin actividad reciente. Útil para limpiar la lista activa y reactivar antes de que se enfríen."
    >
      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
            Umbral WARNING (días)
          </label>
          <NumberInput
            value={warningDays}
            onChange={setWarningDays}
            min={1}
            step={5}
            decimals={0}
          />
        </div>
        <div>
          <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
            Umbral DANGER (días)
          </label>
          <NumberInput value={dangerDays} onChange={setDangerDays} min={1} step={10} decimals={0} />
        </div>
        <p className="text-[12.5px] text-[var(--color-text-tertiary)]">Hoy: {today}</p>
      </div>

      {alerts.length === 0 ? (
        <div className="p-6 bg-[var(--color-surface-alt)] rounded-[14px] text-center">
          <p className="text-[14px] text-[var(--color-text-secondary)]">
            ✓ Sin alertas — todos los clientes/proyectos están activos.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((a) => {
            const Icon =
              a.severity === 'DANGER'
                ? AlertCircle
                : a.severity === 'WARNING'
                  ? AlertTriangle
                  : Info;
            const color =
              a.severity === 'DANGER' ? 'text-[var(--color-red)]' : 'text-[var(--color-orange)]';
            return (
              <div
                key={a.id}
                className="p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[12px] flex items-start gap-3"
              >
                <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${color}`} />
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-[14px] font-semibold">{a.name}</h3>
                    <Pill tone={a.kind === 'CLIENT' ? 'blue' : 'purple'} size="sm">
                      {a.kind}
                    </Pill>
                    <Pill tone={a.severity === 'DANGER' ? 'red' : 'orange'} size="sm">
                      {a.daysInactive === Infinity ? '∞' : `${a.daysInactive}d`}
                    </Pill>
                  </div>
                  <p className="text-[13px] text-[var(--color-text-secondary)]">{a.suggestion}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </LabPageShell>
  );
}
