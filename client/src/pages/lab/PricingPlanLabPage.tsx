import { useState, useMemo } from 'react';
import LabPageShell from './LabPageShell';
import {
  recommendPlan,
  PLANS,
  type UsageMetrics,
  type PlanSlug,
} from '@/lib/insights/pricingPlanRecommender';
import NumberInput from '@/components/ui/NumberInput';
import Switch from '@/components/ui/Switch';
import SegmentedControl from '@/components/ui/SegmentedControl';
import Banner from '@/components/ui/Banner';
import { Money } from '@/components/ui/Money';
import Pill from '@/components/ui/Pill';

export default function PricingPlanLabPage() {
  const [usage, setUsage] = useState<UsageMetrics>({
    invoicesThisMonth: 30,
    activeClients: 15,
    hasBankImports: false,
    usesAiInsights: false,
    hasRecurringContracts: true,
    filesAeatModels: true,
    isAdvisorMode: false,
    exportsForExternalAdvisor: false,
  });
  const [currentPlan, setCurrentPlan] = useState<PlanSlug>('essential');

  const result = useMemo(() => recommendPlan(usage, currentPlan), [usage, currentPlan]);

  function update<K extends keyof UsageMetrics>(key: K, val: UsageMetrics[K]) {
    setUsage((u) => ({ ...u, [key]: val }));
  }

  return (
    <LabPageShell
      title="Recomendador de plan"
      category="Insights"
      description="Indica tu uso real y te decimos qué plan te conviene, con razones concretas."
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] space-y-4">
          <h3 className="text-[14px] font-semibold">Tu plan actual</h3>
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

          <h3 className="text-[14px] font-semibold pt-3 border-t border-[var(--color-border)]">
            Tu uso
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
                Facturas / mes
              </label>
              <NumberInput
                value={usage.invoicesThisMonth}
                onChange={(v) => update('invoicesThisMonth', v)}
                min={0}
                step={1}
                decimals={0}
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
                Clientes activos
              </label>
              <NumberInput
                value={usage.activeClients}
                onChange={(v) => update('activeClients', v)}
                min={0}
                step={1}
                decimals={0}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Switch
              checked={usage.filesAeatModels}
              onChange={(v) => update('filesAeatModels', v)}
              label="Presento modelos AEAT"
            />
            <Switch
              checked={usage.hasBankImports}
              onChange={(v) => update('hasBankImports', v)}
              label="Importo movimientos bancarios"
            />
            <Switch
              checked={usage.usesAiInsights}
              onChange={(v) => update('usesAiInsights', v)}
              label="Uso IA insights / asistente"
            />
            <Switch
              checked={usage.hasRecurringContracts}
              onChange={(v) => update('hasRecurringContracts', v)}
              label="Tengo contratos recurrentes"
            />
            <Switch
              checked={usage.isAdvisorMode}
              onChange={(v) => update('isAdvisorMode', v)}
              label="Soy asesor con clientes (B2B2C)"
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="p-5 bg-[var(--color-surface)] border-2 border-[var(--color-blue,#0A84FF)] rounded-[14px]">
            <div className="flex items-baseline justify-between mb-3">
              <div className="flex items-center gap-2">
                <h3 className="text-[18px] font-bold">Plan {PLANS[result.recommendedPlan].name}</h3>
                <Pill
                  tone={
                    result.action === 'STAY'
                      ? 'green'
                      : result.action === 'UPGRADE'
                        ? 'blue'
                        : 'orange'
                  }
                  size="sm"
                >
                  {result.action}
                </Pill>
              </div>
              <div className="text-right">
                <Money value={PLANS[result.recommendedPlan].priceMonthly} />
                <span className="text-[11px] text-[var(--color-text-tertiary)]">/mes</span>
              </div>
            </div>
            <ul className="space-y-1.5">
              {result.reasons.map((r, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 text-[13px] text-[var(--color-text-secondary)]"
                >
                  <span className="text-[var(--color-blue)] mt-1">→</span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
            {result.monthlyDelta !== 0 && (
              <p className="mt-3 text-[12.5px] text-[var(--color-text-tertiary)]">
                Diferencia con tu plan actual:{' '}
                <strong
                  className={
                    result.monthlyDelta > 0
                      ? 'text-[var(--color-orange)]'
                      : 'text-[var(--color-green)]'
                  }
                >
                  {result.monthlyDelta > 0 ? '+' : ''}
                  <Money value={result.monthlyDelta} />
                </strong>{' '}
                /mes
              </p>
            )}
            {result.annualSavings !== undefined && (
              <Banner variant="info" className="mt-3">
                Si pagas anual ahorras <Money value={result.annualSavings} />
                /año (-20%).
              </Banner>
            )}
          </div>
        </div>
      </div>
    </LabPageShell>
  );
}
