import { useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { classifyLifecycle, type ClientInvoiceTiny } from '@/lib/insights/clientLifecycleStage';
import { Avatar } from '@/components/ui/Avatar';
import Pill from '@/components/ui/Pill';
import { Money } from '@/components/ui/Money';

const TONES = {
  PROSPECT: 'gray',
  NEW: 'blue',
  ACTIVE: 'green',
  GROWING: 'green',
  DORMANT: 'orange',
  LOST: 'red',
  RECOVERED: 'teal',
} as const;

type Demo = { id: string; name: string; invoices: ClientInvoiceTiny[] };

const TODAY = '2026-05-25';

const CLIENTS: Demo[] = [
  { id: 'p1', name: 'Lead Inicial S.L.', invoices: [] },
  { id: 'n1', name: 'Recién Llegada SAS', invoices: [{ date: '2026-05-10', amount: 800 }] },
  {
    id: 'a1',
    name: 'Acme S.L.',
    invoices: [
      { date: '2026-01-15', amount: 1500 },
      { date: '2026-02-15', amount: 1500 },
      { date: '2026-03-15', amount: 1500 },
      { date: '2026-04-15', amount: 1500 },
      { date: '2026-05-15', amount: 1500 },
    ],
  },
  {
    id: 'g1',
    name: 'StartUp Crece',
    invoices: [
      { date: '2025-12-15', amount: 500 },
      { date: '2026-01-15', amount: 500 },
      { date: '2026-02-15', amount: 500 },
      { date: '2026-04-01', amount: 1500 },
      { date: '2026-05-01', amount: 1500 },
    ],
  },
  {
    id: 'd1',
    name: 'Cliente Dormido',
    invoices: [
      { date: '2025-09-15', amount: 1000 },
      { date: '2025-12-15', amount: 1000 },
    ],
  },
  { id: 'l1', name: 'Cliente Perdido', invoices: [{ date: '2025-08-15', amount: 1000 }] },
  {
    id: 'r1',
    name: 'Cliente Recuperado',
    invoices: [
      { date: '2025-09-15', amount: 1000 },
      { date: '2025-10-15', amount: 1000 },
      { date: '2026-04-15', amount: 1000 },
      { date: '2026-05-15', amount: 1000 },
    ],
  },
];

export default function ClientLifecycleLabPage() {
  const results = useMemo(
    () =>
      CLIENTS.map((c) =>
        classifyLifecycle({
          clientId: c.id,
          clientName: c.name,
          invoices: c.invoices,
          today: TODAY,
        }),
      ),
    [],
  );

  return (
    <LabPageShell
      title="Etapas del cliente"
      category="Insights"
      description="Cada cliente recibe automáticamente una etapa (Prospect/New/Active/Growing/Dormant/Lost/Recovered) con sugerencia accionable."
    >
      <div className="space-y-3">
        {results.map((r) => (
          <div
            key={r.clientId}
            className="p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]"
          >
            <div className="flex items-start gap-3">
              <Avatar name={r.clientName} size={40} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-[15px] font-semibold">{r.clientName}</h3>
                  <Pill tone={TONES[r.stage]} size="sm">
                    {r.stage}
                  </Pill>
                  {r.daysSinceLastInvoice !== null && (
                    <span className="text-[11.5px] text-[var(--color-text-tertiary)]">
                      {r.daysSinceLastInvoice} días desde última
                    </span>
                  )}
                </div>
                <p className="text-[12.5px] text-[var(--color-text-secondary)] mb-1">
                  Total: <Money value={r.totalRevenue} /> · Últimos 90 días:{' '}
                  <Money value={r.recentRevenue} />
                  {r.growthRate !== null && (
                    <>
                      {' '}
                      · Crecimiento:{' '}
                      <span
                        className={
                          r.growthRate >= 0
                            ? 'text-[var(--color-green)]'
                            : 'text-[var(--color-red)]'
                        }
                      >
                        {(r.growthRate * 100).toFixed(0)}%
                      </span>
                    </>
                  )}
                </p>
                <p className="text-[13px] text-[var(--color-text)] italic">→ {r.suggestion}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </LabPageShell>
  );
}
