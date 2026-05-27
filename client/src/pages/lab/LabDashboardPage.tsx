import { useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { buildExecutiveSummary } from '@/lib/insights/executiveSummary';
import { Money } from '@/components/ui/Money';
import KpiTrend from '@/components/ui/KpiTrend';
import Banner from '@/components/ui/Banner';
import ProgressDonut from '@/components/ui/ProgressDonut';
import Pill from '@/components/ui/Pill';

export default function LabDashboardPage() {
  const today = new Date().toISOString().slice(0, 10);
  const summary = useMemo(
    () =>
      buildExecutiveSummary({
        reportDate: today,
        mrr: 2480,
        arr: 29760,
        cashAt30: 8500,
        cashAtRisk: false,
        topAlerts: [
          { kind: 'RENEWAL', title: 'Acme S.L. vence en 7 días', urgency: 'URGENT' },
          { kind: 'INACTIVITY', title: 'Tech Innovate sin actividad 35d', urgency: 'NORMAL' },
          { kind: 'AEAT', title: 'Modelo 303 Q2 vence en 18d', urgency: 'NORMAL' },
        ],
        aeatScoreOverall: 88,
        recommendedPlanAction: 'STAY',
      }),
    [today],
  );

  const toneTone =
    summary.tone === 'EXCELLENT'
      ? 'green'
      : summary.tone === 'GOOD'
        ? 'blue'
        : summary.tone === 'WARNING'
          ? 'orange'
          : 'red';

  return (
    <LabPageShell
      title="Dashboard ejecutivo Lab"
      category="Asesor"
      description="Resumen semanal combinando MRR, cashflow, alertas, AEAT y recomendaciones. Ideal para email lunes 9:00."
    >
      <div className="p-6 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[16px]">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-[12px] text-[var(--color-text-tertiary)] uppercase tracking-wider">
              Resumen ejecutivo · {today}
            </p>
            <h2 className="text-[20px] font-bold mt-1">{summary.headline}</h2>
          </div>
          <ProgressDonut
            value={summary.overallHealthScore}
            max={100}
            showPercent
            size={100}
            centerSubLabel="Salud"
          />
        </div>
        <Pill tone={toneTone}>{summary.tone}</Pill>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {summary.kpis.map((k) => (
          <KpiTrend key={k.label} label={k.label} value={k.value} />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
          <h3 className="text-[14px] font-semibold mb-3">Resumen</h3>
          <ul className="space-y-1.5">
            {summary.bullets.map((b, i) => (
              <li
                key={i}
                className="text-[13px] text-[var(--color-text-secondary)] flex items-start gap-2"
              >
                <span className="text-[var(--color-blue)] mt-1">•</span>
                <span>{b}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
          <h3 className="text-[14px] font-semibold mb-3">Recomendaciones</h3>
          <ul className="space-y-1.5">
            {summary.recommendations.map((r, i) => (
              <li key={i} className="text-[13px] text-[var(--color-text)] flex items-start gap-2">
                <span className="text-[var(--color-green)] mt-1">→</span>
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <Banner variant="info" title="Para integrar">
        Este servicio combina insights de bizMetrics, cashflowForecaster, contractRenewalAlerts,
        vatBookValidator y pricingPlanRecommender — todos puros, sin red. El cron job lo genera cada
        lunes 9:00 y lo manda por email al usuario/asesor.
      </Banner>
    </LabPageShell>
  );
}
