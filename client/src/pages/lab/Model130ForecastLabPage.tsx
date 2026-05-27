import { useMemo, useState, useEffect, useRef } from 'react';
import LabPageShell from './LabPageShell';
import { forecastModel130, type DailyTotals } from '@/lib/insights/model130Forecast';
import NumberInput from '@/components/ui/NumberInput';
import SegmentedControl from '@/components/ui/SegmentedControl';
import KpiTrend from '@/components/ui/KpiTrend';
import { Money } from '@/components/ui/Money';
import Banner from '@/components/ui/Banner';
import DescriptionList from '@/components/ui/DescriptionList';
import { api } from '@/lib/api';
import { Sparkles, RefreshCw } from 'lucide-react';

function genDaily(start: string, days: number, gross: number, exp: number): DailyTotals[] {
  const out: DailyTotals[] = [];
  const s = new Date(start + 'T00:00:00Z');
  for (let i = 0; i < days; i++) {
    const d = new Date(s.getTime() + i * 86_400_000);
    out.push({ date: d.toISOString().slice(0, 10), grossIncome: gross, deductibleExpenses: exp });
  }
  return out;
}

interface AiCommentary {
  text: string;
  isMock?: boolean;
}

export default function Model130ForecastLabPage() {
  const [quarter, setQuarter] = useState<1 | 2 | 3 | 4>(2);
  const [avgDailyIncome, setAvgDailyIncome] = useState(200);
  const [avgDailyExpense, setAvgDailyExpense] = useState(40);
  const [commentary, setCommentary] = useState<AiCommentary | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  const daily = useMemo(
    () => [
      ...genDaily('2026-01-01', 90, avgDailyIncome, avgDailyExpense),
      ...genDaily('2026-04-01', 55, avgDailyIncome, avgDailyExpense),
    ],
    [avgDailyIncome, avgDailyExpense],
  );

  async function fetchCommentary(
    q: number,
    income: number,
    expense: number,
    res: ReturnType<typeof forecastModel130>,
  ) {
    setLoadingAi(true);
    try {
      const prompt = `Soy autónomo en España. Estoy en el trimestre ${q}/2026 del Modelo 130 (pago fraccionado IRPF).
Datos: cuota proyectada ${res.projectedDifferentialPayment.toFixed(2)}€, días transcurridos ${res.daysElapsed}/${res.totalDaysInQuarter}, neto proyectado fin de trimestre ${res.projectedNetEndOfQuarter.toFixed(2)}€.
Ingreso medio diario ${income}€, gasto medio diario ${expense}€.
Dame 1-2 frases accionables sobre cómo planificar este pago fraccionado y si hay algo que ajustar antes del cierre trimestral.`;
      const r = await api.post<{ text: string; isMock?: boolean }>('/v1/assistant/chat', {
        messages: [{ role: 'user', content: prompt }],
        stream: false,
      });
      setCommentary({ text: r.text, isMock: r.isMock });
    } catch {
      // silent failure
    } finally {
      setLoadingAi(false);
    }
  }

  const result = useMemo(
    () =>
      forecastModel130({
        period: { year: 2026, quarter },
        daily,
        today,
        previouslyPaid: quarter > 1 ? 540 : 0,
        historicalQuarterTotals: [450, 520, 480, 510],
      }),
    [quarter, daily, today],
  );

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      fetchCommentary(quarter, avgDailyIncome, avgDailyExpense, result);
    }, 800);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [quarter, avgDailyIncome, avgDailyExpense, result.projectedDifferentialPayment]);

  return (
    <LabPageShell
      title="Modelo 130 forecast"
      category="Fiscal"
      description="Proyección del Modelo 130 (pago fraccionado IRPF) en curso con extrapolación lineal y banda de confianza histórica."
    >
      <div className="flex items-center gap-4">
        <label className="text-[13px] text-[var(--color-text-secondary)]">Trimestre</label>
        <SegmentedControl
          value={String(quarter)}
          onChange={(v) => setQuarter(Number(v) as 1 | 2 | 3 | 4)}
          options={[
            { value: '1', label: 'Q1' },
            { value: '2', label: 'Q2' },
            { value: '3', label: 'Q3' },
            { value: '4', label: 'Q4' },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] space-y-3">
          <h3 className="text-[14px] font-semibold">Datos del año (medias)</h3>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Ingreso medio diario
            </label>
            <NumberInput
              value={avgDailyIncome}
              onChange={setAvgDailyIncome}
              min={0}
              step={10}
              decimals={2}
              suffix="€"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Gasto medio diario
            </label>
            <NumberInput
              value={avgDailyExpense}
              onChange={setAvgDailyExpense}
              min={0}
              step={5}
              decimals={2}
              suffix="€"
            />
          </div>
        </div>

        <div className="space-y-3">
          <KpiTrend
            label="Cuota proyectada"
            value={<Money value={result.projectedDifferentialPayment} />}
          />
          <DescriptionList
            layout="inline"
            items={[
              {
                label: 'Días transcurridos Q',
                value: `${result.daysElapsed}/${result.totalDaysInQuarter}`,
              },
              { label: 'Ingresos reales YTD', value: <Money value={result.realGrossIncomeYTD} /> },
              { label: 'Gastos reales YTD', value: <Money value={result.realExpensesYTD} /> },
              {
                label: 'Neto proyectado cierre Q',
                value: <Money value={result.projectedNetEndOfQuarter} />,
              },
            ]}
          />
          {result.hasHistoricalSignal && (
            <Banner variant="info">
              Banda confianza: <Money value={result.confidenceInterval.low} /> —{' '}
              <Money value={result.confidenceInterval.high} />
            </Banner>
          )}
          <Banner variant="success">{result.humanMessage}</Banner>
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
                onClick={() => fetchCommentary(quarter, avgDailyIncome, avgDailyExpense, result)}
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
