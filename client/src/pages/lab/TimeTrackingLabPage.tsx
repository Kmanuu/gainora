import { useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { summarizeTimeEntries, type TimeEntry } from '@/lib/insights/timeTrackingSummary';
import { Money } from '@/components/ui/Money';
import KpiTrend from '@/components/ui/KpiTrend';
import { Avatar } from '@/components/ui/Avatar';
import Pill from '@/components/ui/Pill';

const ENTRIES: TimeEntry[] = [
  {
    id: '1',
    date: '2026-05-19',
    clientId: 'c1',
    clientName: 'Acme S.L.',
    projectId: 'p1',
    projectName: 'Web rediseño',
    taskType: 'dev',
    minutes: 240,
    hourlyRate: 60,
    billable: true,
  },
  {
    id: '2',
    date: '2026-05-20',
    clientId: 'c1',
    clientName: 'Acme S.L.',
    projectId: 'p1',
    projectName: 'Web rediseño',
    taskType: 'reunión',
    minutes: 60,
    hourlyRate: 60,
    billable: true,
  },
  {
    id: '3',
    date: '2026-05-20',
    clientId: 'c1',
    clientName: 'Acme S.L.',
    projectId: 'p1',
    projectName: 'Web rediseño',
    taskType: 'admin',
    minutes: 30,
    hourlyRate: 60,
    billable: false,
  },
  {
    id: '4',
    date: '2026-05-21',
    clientId: 'c2',
    clientName: 'Tech Innovate',
    projectId: 'p2',
    projectName: 'App móvil',
    taskType: 'dev',
    minutes: 180,
    hourlyRate: 80,
    billable: true,
  },
  {
    id: '5',
    date: '2026-05-22',
    clientId: 'c2',
    clientName: 'Tech Innovate',
    projectId: 'p2',
    projectName: 'App móvil',
    taskType: 'reunión',
    minutes: 90,
    hourlyRate: 80,
    billable: true,
  },
  {
    id: '6',
    date: '2026-05-23',
    clientId: 'c3',
    clientName: 'StartUp XYZ',
    projectId: 'p3',
    projectName: 'Auditoría',
    taskType: 'dev',
    minutes: 120,
    hourlyRate: 75,
    billable: true,
  },
];

export default function TimeTrackingLabPage() {
  const r = useMemo(() => summarizeTimeEntries(ENTRIES), []);

  return (
    <LabPageShell
      title="Resumen de horas trackeadas"
      category="Insights"
      description="Agrupa todas tus entradas de tiempo por cliente, proyecto y tipo de tarea con totales económicos."
    >
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <KpiTrend label="Horas totales" value={`${r.totalHours} h`} />
        <KpiTrend label="Facturable" value={<Money value={r.totalAmount} />} trendMeaning="good" />
        <KpiTrend label="Tarifa media" value={<Money value={r.averageRate} />} />
        <KpiTrend label="% billable" value={`${r.billablePercent}%`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
          <h3 className="text-[14px] font-semibold mb-3">Por cliente</h3>
          <div className="space-y-3">
            {r.byClient.map((c) => (
              <div key={c.clientId} className="flex items-center gap-3">
                <Avatar name={c.clientName} size={36} />
                <div className="flex-1 min-w-0">
                  <p className="text-[13.5px] font-semibold truncate">{c.clientName}</p>
                  <p className="text-[12px] text-[var(--color-text-tertiary)]">
                    {c.totalHours}h · {c.entryCount} entradas · <Money value={c.totalAmount} />
                  </p>
                </div>
                <Pill tone="blue" size="sm">
                  {c.averageRate}€/h
                </Pill>
              </div>
            ))}
          </div>
        </div>

        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
          <h3 className="text-[14px] font-semibold mb-3">Por proyecto</h3>
          <div className="space-y-3">
            {r.byProject.map((p) => (
              <div key={p.projectId}>
                <div className="flex items-center justify-between mb-1">
                  <p className="text-[13.5px] font-semibold">{p.projectName}</p>
                  <span className="text-[12px] text-[var(--color-text-tertiary)]">
                    {p.hoursShare}%
                  </span>
                </div>
                <div className="w-full h-2 bg-[var(--color-surface-alt)] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[var(--color-blue,#0A84FF)]"
                    style={{ width: `${p.hoursShare}%` }}
                  />
                </div>
                <p className="text-[11.5px] text-[var(--color-text-tertiary)] mt-1">
                  {p.totalHours}h · {p.activeDays} días · <Money value={p.totalAmount} />
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
        <h3 className="text-[14px] font-semibold mb-3">Por tipo de tarea</h3>
        <div className="flex flex-wrap gap-3">
          {r.byTaskType.map((t) => (
            <div
              key={t.taskType}
              className="px-3 py-2 bg-[var(--color-surface-alt)] rounded-[10px]"
            >
              <p className="text-[12px] text-[var(--color-text-tertiary)] uppercase tracking-wider">
                {t.taskType}
              </p>
              <p className="text-[16px] font-semibold">
                {t.totalHours}h{' '}
                <span className="text-[12px] font-normal text-[var(--color-text-secondary)]">
                  ({t.hoursShare}%)
                </span>
              </p>
            </div>
          ))}
        </div>
      </div>
    </LabPageShell>
  );
}
