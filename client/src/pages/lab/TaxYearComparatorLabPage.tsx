import { useState, useMemo, useEffect, useRef } from 'react';
import LabPageShell from './LabPageShell';
import { compareTaxYears, type AnnualTaxSnapshot } from '@/lib/insights/taxYearComparator';
import NumberInput from '@/components/ui/NumberInput';
import { Money } from '@/components/ui/Money';
import KpiTrend from '@/components/ui/KpiTrend';
import Banner from '@/components/ui/Banner';
import { api } from '@/lib/api';
import { Sparkles, RefreshCw } from 'lucide-react';

const PREV: AnnualTaxSnapshot = {
  year: 2025,
  totalRevenue: 50000,
  totalDeductibleExpenses: 10000,
  totalVatCharged: 10500,
  totalVatPaid: 2100,
  totalIrpfWithheld: 7500,
  numInvoices: 40,
  numClients: 10,
};

interface AiCommentary {
  text: string;
  isMock?: boolean;
}

export default function TaxYearComparatorLabPage() {
  const [curr, setCurr] = useState<AnnualTaxSnapshot>({
    year: 2026,
    totalRevenue: 60000,
    totalDeductibleExpenses: 18000,
    totalVatCharged: 12600,
    totalVatPaid: 3780,
    totalIrpfWithheld: 9000,
    numInvoices: 45,
    numClients: 12,
  });

  const diff = useMemo(() => compareTaxYears(curr, PREV), [curr]);
  const [commentary, setCommentary] = useState<AiCommentary | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async function fetchCommentary(d: ReturnType<typeof compareTaxYears>, _c: AnnualTaxSnapshot) {
    setLoadingAi(true);
    try {
      const flagsSummary =
        d.flags.length === 0 ? 'sin banderas de riesgo' : d.flags.map((f) => f.message).join('; ');
      const prompt = `Soy autónomo en España comparando mis ejercicios fiscales 2025 vs 2026.
Variación ingresos: ${d.revenue.deltaPct > 0 ? '+' : ''}${d.revenue.deltaPct.toFixed(1)}%, gastos: ${d.expenses.deltaPct > 0 ? '+' : ''}${d.expenses.deltaPct.toFixed(1)}%, neto: ${d.netIncome.deltaPct > 0 ? '+' : ''}${d.netIncome.deltaPct.toFixed(1)}%.
Alertas AEAT: ${flagsSummary}.
Dame 1-2 consejos concretos para evitar problemas con Hacienda dado este perfil año sobre año.`;
      const res = await api.post<{ text: string; isMock?: boolean }>('/v1/assistant/chat', {
        messages: [{ role: 'user', content: prompt }],
        stream: false,
      });
      setCommentary({ text: res.text, isMock: res.isMock });
    } catch {
      // silent failure
    } finally {
      setLoadingAi(false);
    }
  }

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      fetchCommentary(diff, curr);
    }, 800);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [diff.netIncome.deltaPct, diff.flags.length]);

  function update<K extends keyof AnnualTaxSnapshot>(k: K, v: number) {
    setCurr((c) => ({ ...c, [k]: v }));
  }

  return (
    <LabPageShell
      title="Comparador años fiscales"
      category="Fiscal"
      description="Compara tu año vigente con el anterior y detecta drift sospechoso para evitar inspección AEAT."
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <KpiTrend
          label="Ingresos"
          value={<Money value={curr.totalRevenue} />}
          changePct={diff.revenue.deltaPct}
          comparePeriod="vs 2025"
        />
        <KpiTrend
          label="Gastos"
          value={<Money value={curr.totalDeductibleExpenses} />}
          changePct={diff.expenses.deltaPct}
          comparePeriod="vs 2025"
          trendMeaning="bad"
        />
        <KpiTrend
          label="Neto"
          value={<Money value={diff.netIncome.current} />}
          changePct={diff.netIncome.deltaPct}
          comparePeriod="vs 2025"
        />
        <KpiTrend
          label="IVA neto a pagar"
          value={<Money value={diff.vatNet.current} />}
          changePct={diff.vatNet.deltaPct}
          comparePeriod="vs 2025"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] space-y-3">
          <h3 className="text-[14px] font-semibold mb-2">Año actual ({curr.year}) — editable</h3>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1">
              Ingresos
            </label>
            <NumberInput
              value={curr.totalRevenue}
              onChange={(v) => update('totalRevenue', v)}
              min={0}
              step={1000}
              decimals={2}
              suffix="€"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1">
              Gastos deducibles
            </label>
            <NumberInput
              value={curr.totalDeductibleExpenses}
              onChange={(v) => update('totalDeductibleExpenses', v)}
              min={0}
              step={500}
              decimals={2}
              suffix="€"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1">
              IRPF retenido
            </label>
            <NumberInput
              value={curr.totalIrpfWithheld}
              onChange={(v) => update('totalIrpfWithheld', v)}
              min={0}
              step={100}
              decimals={2}
              suffix="€"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1">
              Nº facturas
            </label>
            <NumberInput
              value={curr.numInvoices}
              onChange={(v) => update('numInvoices', v)}
              min={0}
              step={1}
              decimals={0}
            />
          </div>
        </div>

        <div className="space-y-3">
          {diff.flags.length === 0 ? (
            <Banner variant="success" title="Sin banderas">
              No hay drift sospechoso. Cierre limpio.
            </Banner>
          ) : (
            diff.flags.map((f) => (
              <Banner
                key={f.code}
                variant={
                  f.severity === 'danger' ? 'danger' : f.severity === 'warning' ? 'warning' : 'info'
                }
                title={f.code}
              >
                {f.message}
              </Banner>
            ))
          )}
        </div>
      </div>
      {(loadingAi || commentary) && (
        <div className="rounded-[14px] p-4 bg-gradient-to-r from-purple-500/10 to-violet-500/5 border border-purple-500/20">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-purple-500/15">
              <Sparkles className="h-3.5 w-3.5 text-purple-400" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-400">
                  GainoraAI
                </span>
                {commentary?.isMock && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300">
                    demo
                  </span>
                )}
              </div>
              {loadingAi && !commentary ? (
                <div className="space-y-1.5">
                  <div className="h-3 w-3/4 rounded bg-purple-500/15 animate-pulse" />
                  <div className="h-3 w-1/2 rounded bg-purple-500/10 animate-pulse" />
                </div>
              ) : (
                <p className="text-[13px] text-[var(--color-text-secondary)] leading-relaxed">
                  {commentary?.text}
                </p>
              )}
            </div>
            {!loadingAi && (
              <button
                onClick={() => fetchCommentary(diff, curr)}
                className="shrink-0 text-purple-400/60 hover:text-purple-400 transition-colors"
                title="Regenerar"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </LabPageShell>
  );
}
