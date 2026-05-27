import { useMemo } from 'react';
import LabPageShell from './LabPageShell';
import {
  computeBizMetrics,
  mrrTimeSeries,
  type SubscriptionSnapshot,
} from '@/lib/insights/bizMetricsForAdvisor';
import KpiTrend from '@/components/ui/KpiTrend';
import { Money } from '@/components/ui/Money';
import { TrendingUp, Users, AlertOctagon, Wallet, Repeat, Activity } from 'lucide-react';

const DEMO_SUBS: SubscriptionSnapshot[] = [
  { accountId: 's1', status: 'ACTIVE', monthlyAmount: 19.9, startedAt: '2025-09-01' },
  { accountId: 's2', status: 'ACTIVE', monthlyAmount: 19.9, startedAt: '2025-10-15' },
  { accountId: 's3', status: 'ACTIVE', monthlyAmount: 9.9, startedAt: '2025-11-20' },
  { accountId: 's4', status: 'ACTIVE', monthlyAmount: 49.9, startedAt: '2026-01-15' },
  { accountId: 's5', status: 'ACTIVE', monthlyAmount: 9.9, startedAt: '2026-02-01' },
  { accountId: 's6', status: 'ACTIVE', monthlyAmount: 19.9, startedAt: '2026-03-10' },
  { accountId: 's7', status: 'ACTIVE', monthlyAmount: 19.9, startedAt: '2026-04-05' },
  { accountId: 's8', status: 'ACTIVE', monthlyAmount: 9.9, startedAt: '2026-04-20' },
  {
    accountId: 's9',
    status: 'CANCELED',
    monthlyAmount: 9.9,
    startedAt: '2025-09-01',
    canceledAt: '2026-05-10',
  },
  { accountId: 's10', status: 'ACTIVE', monthlyAmount: 19.9, startedAt: '2026-05-01' },
  { accountId: 's11', status: 'ACTIVE', monthlyAmount: 19.9, startedAt: '2026-05-15' },
];

export default function AsesorKpisLabPage() {
  const result = useMemo(
    () =>
      computeBizMetrics({
        subscriptions: DEMO_SUBS,
        period: { from: '2026-05-01', to: '2026-05-31' },
        cac: 50,
      }),
    [],
  );

  const series = useMemo(() => mrrTimeSeries(DEMO_SUBS, 12, '2026-05-31'), []);
  const maxMrr = Math.max(...series.map((s) => s.mrr), 1);

  return (
    <LabPageShell
      title="KPIs SaaS para asesor"
      category="Asesor"
      description="Métricas para asesores B2B2C: MRR, ARR, churn, ARPA, LTV, CAC payback, Quick Ratio + serie temporal."
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <KpiTrend
          label="MRR"
          value={<Money value={result.mrr} />}
          icon={<Wallet className="w-4 h-4" />}
        />
        <KpiTrend
          label="ARR"
          value={<Money value={result.arr} />}
          icon={<TrendingUp className="w-4 h-4" />}
        />
        <KpiTrend
          label="Cuentas activas"
          value={result.activeAtEnd.toString()}
          icon={<Users className="w-4 h-4" />}
        />
        <KpiTrend
          label="Nuevas (mes)"
          value={`+${result.newAccounts}`}
          trendMeaning="good"
          icon={<Activity className="w-4 h-4" />}
        />
        <KpiTrend
          label="Churned"
          value={result.churnedAccounts.toString()}
          trendMeaning="bad"
          icon={<AlertOctagon className="w-4 h-4" />}
        />
        <KpiTrend
          label="Churn rate"
          value={`${(result.churnRate * 100).toFixed(2)}%`}
          trendMeaning="bad"
        />
        <KpiTrend label="ARPA" value={<Money value={result.arpa} />} />
        <KpiTrend
          label="LTV"
          value={result.ltv === Infinity ? '∞' : <Money value={result.ltv} />}
          icon={<Repeat className="w-4 h-4" />}
        />
        <KpiTrend
          label="CAC payback"
          value={result.cacPaybackMonths ? `${result.cacPaybackMonths.toFixed(1)} m` : '—'}
        />
      </div>

      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
        <h3 className="text-[14px] font-semibold mb-3">MRR — últimos 12 meses</h3>
        <div className="flex items-end gap-2 h-[160px]">
          {series.map((p) => (
            <div key={p.month} className="flex-1 flex flex-col items-center justify-end">
              <div
                className="w-full bg-[var(--color-blue,#0A84FF)] rounded-t-[4px] hover:opacity-80 transition-opacity"
                style={{ height: `${(p.mrr / maxMrr) * 140}px`, minHeight: '4px' }}
                title={`${p.month}: €${p.mrr}`}
              />
              <p className="text-[10px] text-[var(--color-text-tertiary)] mt-1 font-mono">
                {p.month.slice(5)}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
        <h3 className="text-[14px] font-semibold mb-2">Quick Ratio</h3>
        <p className="text-[28px] font-bold">
          {result.quickRatio === Infinity ? '∞' : result.quickRatio.toFixed(2)}
        </p>
        <p className="text-[13px] text-[var(--color-text-secondary)] mt-1">
          {result.quickRatio >= 4
            ? '🚀 Crecimiento muy saludable'
            : result.quickRatio >= 1
              ? '✓ Crecimiento positivo'
              : '⚠️ Estás perdiendo más que ganando'}
        </p>
      </div>
    </LabPageShell>
  );
}
