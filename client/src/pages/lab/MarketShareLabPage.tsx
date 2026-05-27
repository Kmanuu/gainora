import { useState, useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { estimateMarketShare } from '@/lib/insights/marketShareEstimator';
import NumberInput from '@/components/ui/NumberInput';
import { Money } from '@/components/ui/Money';
import KpiTrend from '@/components/ui/KpiTrend';
import Banner from '@/components/ui/Banner';
import Pill from '@/components/ui/Pill';

export default function MarketShareLabPage() {
  const [mrr, setMrr] = useState(50_000);
  const r = useMemo(() => estimateMarketShare({ gainoraMRR: mrr }), [mrr]);

  return (
    <LabPageShell
      title="Estimador cuota de mercado"
      category="Asesor"
      description="Compara la MRR de Gainora con competidores conocidos (Holded, A3, Quipu, Anfix, Contasimple). Datos orientativos para inversores y dashboards."
    >
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-5 items-start">
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] space-y-3">
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              MRR Gainora actual
            </label>
            <NumberInput
              value={mrr}
              onChange={setMrr}
              min={0}
              step={5000}
              decimals={0}
              suffix="€"
            />
          </div>
        </div>
        <div className="space-y-2 min-w-[220px]">
          <KpiTrend label="Posición" value={`#${r.position}`} />
          <KpiTrend label="Cuota Gainora" value={`${(r.gainoraShare * 100).toFixed(2)}%`} />
          {r.gapToNext !== null && (
            <KpiTrend label="Para subir 1 puesto" value={<Money value={r.gapToNext} />} />
          )}
        </div>
      </div>

      <Banner variant={r.position === 1 ? 'success' : 'info'}>{r.humanMessage}</Banner>

      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
        <h3 className="text-[14px] font-semibold mb-3">Ranking del sector (MRR €/mes)</h3>
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-[var(--color-text-tertiary)] border-b border-[var(--color-border)]">
              <th className="py-2 pr-3 w-12">#</th>
              <th className="py-2 pr-3">Competidor</th>
              <th className="py-2 pr-3 text-right">MRR</th>
              <th className="py-2 text-right">Cuota</th>
            </tr>
          </thead>
          <tbody>
            {r.shares.map((s, i) => (
              <tr
                key={s.competitor}
                className={`border-b border-[var(--color-border)] ${s.competitor === 'GAINORA' ? 'bg-[rgba(10,132,255,0.05)] font-semibold' : ''}`}
              >
                <td className="py-2 pr-3 font-mono">{i + 1}</td>
                <td className="py-2 pr-3">
                  {s.competitor}
                  {s.competitor === 'GAINORA' && (
                    <Pill tone="blue" size="sm" className="ml-2">
                      tú
                    </Pill>
                  )}
                </td>
                <td className="py-2 pr-3 text-right">
                  <Money value={s.mrr} />
                </td>
                <td className="py-2 text-right">
                  <div className="inline-block w-24 h-2 bg-[var(--color-surface-alt)] rounded-full overflow-hidden mr-2 align-middle">
                    <div
                      className="h-full bg-[var(--color-blue,#0A84FF)]"
                      style={{ width: `${Math.min(100, s.sharePercent * 3)}%` }}
                    />
                  </div>
                  <span>{s.sharePercent.toFixed(1)}%</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </LabPageShell>
  );
}
