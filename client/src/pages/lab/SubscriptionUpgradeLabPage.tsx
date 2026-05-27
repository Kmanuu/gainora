import { useState, useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { calculateUpgradeFlow } from '@/lib/insights/subscriptionUpgradeFlow';
import { PLANS, type PlanSlug } from '@/lib/insights/pricingPlanRecommender';
import SegmentedControl from '@/components/ui/SegmentedControl';
import KpiTrend from '@/components/ui/KpiTrend';
import { Money } from '@/components/ui/Money';
import Banner from '@/components/ui/Banner';
import DescriptionList from '@/components/ui/DescriptionList';
import Pill from '@/components/ui/Pill';

export default function SubscriptionUpgradeLabPage() {
  const [currentPlan, setCurrentPlan] = useState<PlanSlug>('essential');
  const [newPlan, setNewPlan] = useState<PlanSlug>('pro');
  const [changeDate, setChangeDate] = useState('2026-05-15');

  const result = useMemo(
    () =>
      calculateUpgradeFlow({
        currentPlanMonthlyPrice: PLANS[currentPlan].priceMonthly,
        newPlanMonthlyPrice: PLANS[newPlan].priceMonthly,
        currentCycleStart: '2026-05-01',
        currentCycleEnd: '2026-05-31',
        changeDate,
      }),
    [currentPlan, newPlan, changeDate],
  );

  return (
    <LabPageShell
      title="Cambio de plan prorrateado"
      category="Insights"
      description="Calcula importe a cobrar / crédito al cambiar de plan en mitad del ciclo de facturación."
    >
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-5 items-start">
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] space-y-4">
          <div>
            <p className="text-xs text-[var(--color-text-secondary)] uppercase tracking-wider mb-2">
              Plan actual
            </p>
            <SegmentedControl
              value={currentPlan}
              onChange={(v) => setCurrentPlan(v as PlanSlug)}
              options={[
                { value: 'free', label: 'Free' },
                { value: 'essential', label: 'Essential' },
                { value: 'pro', label: 'Pro' },
                { value: 'max', label: 'Max' },
              ]}
            />
          </div>
          <div>
            <p className="text-xs text-[var(--color-text-secondary)] uppercase tracking-wider mb-2">
              Plan nuevo
            </p>
            <SegmentedControl
              value={newPlan}
              onChange={(v) => setNewPlan(v as PlanSlug)}
              options={[
                { value: 'free', label: 'Free' },
                { value: 'essential', label: 'Essential' },
                { value: 'pro', label: 'Pro' },
                { value: 'max', label: 'Max' },
              ]}
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Fecha del cambio
            </label>
            <input
              type="date"
              value={changeDate}
              onChange={(e) => setChangeDate(e.target.value)}
              min="2026-05-01"
              max="2026-05-31"
              className="h-10 px-3 rounded-[8px] border border-[var(--color-border-medium)] bg-[var(--color-surface)] text-[14px]"
            />
            <p className="text-[11.5px] text-[var(--color-text-tertiary)] mt-1">
              Ciclo: 1 → 31 mayo
            </p>
          </div>
        </div>

        <div className="space-y-2 min-w-[260px]">
          <Pill
            tone={
              result.changeType === 'UPGRADE'
                ? 'blue'
                : result.changeType === 'DOWNGRADE'
                  ? 'orange'
                  : 'gray'
            }
          >
            {result.changeType}
          </Pill>
          <KpiTrend
            label={result.immediateCharge > 0 ? 'A cobrar ahora' : 'Crédito generado'}
            value={<Money value={Math.abs(result.immediateCharge)} />}
            trendMeaning={result.immediateCharge > 0 ? 'bad' : 'good'}
          />
          <KpiTrend
            label="Próximo cobro"
            value={<Money value={result.nextFullChargeAmount} />}
            comparePeriod={result.nextFullChargeDate}
          />
        </div>
      </div>

      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
        <h3 className="text-[14px] font-semibold mb-3">Desglose</h3>
        <DescriptionList
          layout="inline"
          items={[
            { label: 'Días del ciclo', value: `${result.cycleDays}d` },
            { label: 'Días consumidos', value: `${result.daysUsed}d` },
            { label: 'Días restantes', value: `${result.daysRemaining}d` },
            { label: 'Ya cobrado plan actual', value: <Money value={result.alreadyPaid} /> },
            {
              label: 'Consumido (proporcional)',
              value: <Money value={result.consumedAtCurrentRate} />,
            },
            { label: 'Crédito acumulado', value: <Money value={result.creditAccumulated} /> },
            { label: 'Prorrate nuevo plan', value: <Money value={result.newPlanProrate} /> },
            { label: 'Cargo inmediato', value: <Money value={result.immediateCharge} /> },
          ]}
        />
      </div>

      <Banner
        variant={
          result.immediateCharge > 0 ? 'warning' : result.immediateCharge < 0 ? 'success' : 'info'
        }
      >
        {result.humanMessage}
      </Banner>
    </LabPageShell>
  );
}
