import { useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { analyzeAttribution, type AttributedInvoice } from '@/lib/insights/revenueAttribution';
import { Money } from '@/components/ui/Money';
import KpiTrend from '@/components/ui/KpiTrend';
import Pill from '@/components/ui/Pill';

const INVOICES: AttributedInvoice[] = [
  { invoiceId: '1', clientId: 'c1', source: 'WEB', amount: 1000, date: '2026-01-15' },
  { invoiceId: '2', clientId: 'c1', source: 'WEB', amount: 500, date: '2026-02-15' },
  { invoiceId: '3', clientId: 'c1', source: 'WEB', amount: 500, date: '2026-03-15' },
  { invoiceId: '4', clientId: 'c2', source: 'LINKEDIN', amount: 2000, date: '2026-03-01' },
  { invoiceId: '5', clientId: 'c5', source: 'LINKEDIN', amount: 1800, date: '2026-04-15' },
  { invoiceId: '6', clientId: 'c3', source: 'WORD_OF_MOUTH', amount: 800, date: '2026-04-01' },
  { invoiceId: '7', clientId: 'c6', source: 'WORD_OF_MOUTH', amount: 1200, date: '2026-05-01' },
  { invoiceId: '8', clientId: 'c4', source: 'GOOGLE_ADS', amount: 1500, date: '2026-05-01' },
  { invoiceId: '9', clientId: 'c7', source: 'EVENT', amount: 600, date: '2026-02-20' },
];

const COSTS = { GOOGLE_ADS: 500, LINKEDIN: 200, WEB: 80, EVENT: 250 };

export default function RevenueAttributionLabPage() {
  const result = useMemo(() => analyzeAttribution({ invoices: INVOICES, costs: COSTS }), []);

  return (
    <LabPageShell
      title="Atribución de ingresos por fuente"
      category="Insights"
      description="Qué canal de captación te trae cada euro. ROI por fuente y ranking, para reinvertir donde funciona."
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <KpiTrend label="Ingresos totales" value={<Money value={result.totalRevenue} />} />
        <KpiTrend label="Inversión total" value={<Money value={result.totalCost} />} />
        <KpiTrend
          label="ROI global"
          value={
            result.totalCost > 0 ? `×${(result.totalRevenue / result.totalCost).toFixed(1)}` : '—'
          }
          trendMeaning="good"
        />
      </div>

      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
        <h3 className="text-[14px] font-semibold mb-3">Por fuente</h3>
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-[var(--color-text-tertiary)] border-b border-[var(--color-border)]">
              <th className="py-2 pr-3">Fuente</th>
              <th className="py-2 pr-3 text-right">Clientes</th>
              <th className="py-2 pr-3 text-right">Coste</th>
              <th className="py-2 pr-3 text-right">Ingresos</th>
              <th className="py-2 pr-3 text-right">€/cliente</th>
              <th className="py-2 text-right">ROI</th>
            </tr>
          </thead>
          <tbody>
            {result.breakdown.map((b) => (
              <tr key={b.source} className="border-b border-[var(--color-border)]">
                <td className="py-2 pr-3">
                  <Pill
                    tone={
                      b.source === result.topRevenueSource
                        ? 'green'
                        : b.source === result.bestRoiSource
                          ? 'blue'
                          : 'gray'
                    }
                    size="sm"
                  >
                    {b.source}
                  </Pill>
                </td>
                <td className="py-2 pr-3 text-right">{b.uniqueClients}</td>
                <td className="py-2 pr-3 text-right">
                  <Money value={b.cost} />
                </td>
                <td className="py-2 pr-3 text-right font-semibold">
                  <Money value={b.revenue} />
                </td>
                <td className="py-2 pr-3 text-right">
                  <Money value={b.avgPerClient} />
                </td>
                <td className="py-2 text-right">
                  <span
                    className={
                      b.roi === Infinity
                        ? 'text-[var(--color-green)]'
                        : b.roi >= 3
                          ? 'text-[var(--color-green)]'
                          : b.roi >= 1
                            ? 'text-[var(--color-blue)]'
                            : 'text-[var(--color-orange)]'
                    }
                  >
                    {b.roi === Infinity ? '∞' : `×${b.roi.toFixed(2)}`}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[12px]">
          <p className="text-[11px] text-[var(--color-text-tertiary)] uppercase tracking-wider">
            Top revenue
          </p>
          <p className="text-[18px] font-bold mt-1">{result.topRevenueSource}</p>
        </div>
        <div className="p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[12px]">
          <p className="text-[11px] text-[var(--color-text-tertiary)] uppercase tracking-wider">
            Best ROI (con coste)
          </p>
          <p className="text-[18px] font-bold mt-1">{result.bestRoiSource ?? '—'}</p>
        </div>
      </div>
    </LabPageShell>
  );
}
