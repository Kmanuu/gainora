import { useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { generateRenewalAlerts, type Contract } from '@/lib/insights/contractRenewalAlerts';
import { Money } from '@/components/ui/Money';
import KpiTrend from '@/components/ui/KpiTrend';
import Pill from '@/components/ui/Pill';
import { Avatar } from '@/components/ui/Avatar';

const CONTRACTS: Contract[] = [
  {
    id: 'c1',
    clientId: '1',
    clientName: 'Acme S.L.',
    startDate: '2025-06-01',
    endDate: '2026-05-30',
    monthlyAmount: 500,
    autoRenew: false,
    noticeDays: 30,
  },
  {
    id: 'c2',
    clientId: '2',
    clientName: 'Tech Innovate',
    startDate: '2025-08-01',
    endDate: '2026-06-15',
    monthlyAmount: 1200,
    autoRenew: false,
    noticeDays: 15,
  },
  {
    id: 'c3',
    clientId: '3',
    clientName: 'StartUp XYZ',
    startDate: '2025-10-01',
    endDate: '2026-07-01',
    monthlyAmount: 300,
    autoRenew: true,
    noticeDays: 10,
  },
  {
    id: 'c4',
    clientId: '4',
    clientName: 'García Pérez SC',
    startDate: '2025-12-01',
    endDate: '2026-08-15',
    monthlyAmount: 800,
    autoRenew: false,
    noticeDays: 60,
  },
];

const TONE_BY_URGENCY = {
  CRITICAL: 'red',
  URGENT: 'orange',
  NORMAL: 'blue',
  INFO: 'gray',
} as const;

export default function ContractRenewalsLabPage() {
  const today = new Date().toISOString().slice(0, 10);
  const r = useMemo(
    () => generateRenewalAlerts({ contracts: CONTRACTS, today, horizonDays: 120 }),
    [today],
  );

  return (
    <LabPageShell
      title="Alertas de renovación de contratos"
      category="Insights"
      description="No pierdas ingresos recurrentes — avisa con tiempo de los contratos que están por finalizar, agrupados por urgencia."
    >
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <KpiTrend label="Críticos" value={r.byUrgency.CRITICAL.toString()} trendMeaning="bad" />
        <KpiTrend label="Urgentes" value={r.byUrgency.URGENT.toString()} trendMeaning="bad" />
        <KpiTrend label="Normales" value={r.byUrgency.NORMAL.toString()} />
        <KpiTrend
          label="ARR en riesgo"
          value={<Money value={r.totalArrAtRisk} />}
          trendMeaning="bad"
        />
      </div>

      <div className="space-y-3">
        {r.alerts.length === 0 ? (
          <p className="text-[14px] text-[var(--color-text-secondary)] text-center py-8">
            Sin contratos próximos a renovar.
          </p>
        ) : (
          r.alerts.map((a) => (
            <div
              key={a.contractId}
              className="p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] flex items-start gap-3"
            >
              <Avatar name={a.clientName} size={42} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-[14.5px] font-semibold">{a.clientName}</h3>
                  <Pill tone={TONE_BY_URGENCY[a.urgency]} size="sm">
                    {a.urgency}
                  </Pill>
                  {a.autoRenew && (
                    <Pill tone="green" size="sm">
                      AUTO
                    </Pill>
                  )}
                </div>
                <p className="text-[12.5px] text-[var(--color-text-secondary)]">
                  Fin: <span className="font-mono">{a.endDate}</span> ({a.daysToEnd}d) · Pre-aviso:{' '}
                  <span className="font-mono">{a.lastChanceDate}</span> ({a.daysToLastChance}d) ·
                  <Money value={a.monthlyAmount} />
                  /mes · ARR <Money value={a.arrAtRisk} />
                </p>
                <p className="text-[13px] mt-1.5 italic text-[var(--color-text)]">
                  → {a.suggestion}
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </LabPageShell>
  );
}
