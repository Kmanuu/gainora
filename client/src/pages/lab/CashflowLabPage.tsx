import { useMemo, useState, useEffect, useRef } from 'react';
import LabPageShell from './LabPageShell';
import { forecastCashflow, type CashflowInput } from '@/lib/insights/cashflowForecaster';
import { Money } from '@/components/ui/Money';
import NumberInput from '@/components/ui/NumberInput';
import KpiTrend from '@/components/ui/KpiTrend';
import Banner from '@/components/ui/Banner';
import { api } from '@/lib/api';
import { Sparkles, RefreshCw } from 'lucide-react';

interface AiCommentary {
  text: string;
  isMock?: boolean;
}

export default function CashflowLabPage() {
  const [balance, setBalance] = useState(10000);
  const [commentary, setCommentary] = useState<AiCommentary | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const today = new Date().toISOString().slice(0, 10);

  const input = useMemo<CashflowInput>(
    () => ({
      currentBalance: balance,
      today,
      pendingInvoices: [
        {
          id: '1',
          amount: 3500,
          expectedDate: addDays(today, 15),
          direction: 'INFLOW',
          probability: 0.9,
        },
        { id: '2', amount: 1200, expectedDate: addDays(today, 22), direction: 'INFLOW' },
        { id: '3', amount: 800, expectedDate: addDays(today, 10), direction: 'OUTFLOW' },
      ],
      recurringFlows: [
        {
          id: 'r1',
          amount: 60,
          direction: 'OUTFLOW',
          frequency: 'MONTHLY',
          nextOccurrence: addDays(today, 5),
        },
        {
          id: 'r2',
          amount: 1200,
          direction: 'INFLOW',
          frequency: 'MONTHLY',
          nextOccurrence: addDays(today, 8),
        },
      ],
      fiscalObligations: [{ id: 'mod303', dueDate: addDays(today, 38), estimatedAmount: 1500 }],
    }),
    [balance, today],
  );

  const result = useMemo(() => forecastCashflow(input), [input]);

  async function fetchCommentary(r: ReturnType<typeof forecastCashflow>, bal: number) {
    setLoadingAi(true);
    try {
      const prompt = `Soy autónomo en España. Mi saldo actual es ${bal}€.
Proyección cashflow: en 30 días ${r.balanceAt30.toFixed(2)}€, 60 días ${r.balanceAt60.toFixed(2)}€, 90 días ${r.balanceAt90.toFixed(2)}€.
${r.riskOfOverdraft ? `ALERTA: riesgo de descubierto el ${r.minBalanceDate} con saldo mínimo ${r.minBalance.toFixed(2)}€.` : 'Sin riesgo de descubierto detectado.'}
Dame 1-2 recomendaciones concretas para gestionar este cashflow y evitar problemas de liquidez.`;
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
      fetchCommentary(result, balance);
    }, 800);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [result.balanceAt30, result.riskOfOverdraft]);

  return (
    <LabPageShell
      title="Cashflow 30 / 60 / 90 días"
      category="Insights"
      description="Predicción del saldo bancario combinando cobros pendientes, gastos previstos, contratos recurrentes y obligaciones AEAT."
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiTrend label="Hoy" value={<Money value={balance} />} />
        <KpiTrend
          label="En 30 días"
          value={<Money value={result.balanceAt30} />}
          changePct={percentChange(balance, result.balanceAt30)}
          comparePeriod="vs hoy"
        />
        <KpiTrend
          label="En 60 días"
          value={<Money value={result.balanceAt60} />}
          changePct={percentChange(balance, result.balanceAt60)}
          comparePeriod="vs hoy"
        />
        <KpiTrend
          label="En 90 días"
          value={<Money value={result.balanceAt90} />}
          changePct={percentChange(balance, result.balanceAt90)}
          comparePeriod="vs hoy"
        />
      </div>

      {result.riskOfOverdraft && (
        <Banner variant="danger" title={`Riesgo de descubierto el ${result.minBalanceDate}`}>
          Saldo proyectado: <Money value={result.minBalance} />
        </Banner>
      )}

      <div className="p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[12px]">
        <h3 className="text-[14px] font-semibold mb-3">Saldo actual editable</h3>
        <div className="flex items-center gap-3">
          <NumberInput value={balance} onChange={setBalance} step={500} decimals={2} suffix="€" />
          <span className="text-xs text-[var(--color-text-tertiary)]">
            Cambia el saldo y observa el recálculo en vivo.
          </span>
        </div>
      </div>

      <div className="p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[12px]">
        <h3 className="text-[14px] font-semibold mb-3">Serie día a día (próximos 30 días)</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-[12.5px]">
            <thead>
              <tr className="text-left text-[var(--color-text-tertiary)] border-b border-[var(--color-border)]">
                <th className="py-2 pr-3">Fecha</th>
                <th className="py-2 px-3 text-right">Entradas</th>
                <th className="py-2 px-3 text-right">Salidas</th>
                <th className="py-2 px-3 text-right">Neto</th>
                <th className="py-2 pl-3 text-right">Saldo</th>
              </tr>
            </thead>
            <tbody>
              {result.series.slice(0, 30).map((p) => (
                <tr
                  key={p.date}
                  className={
                    p.netFlow !== 0 ? 'border-b border-[var(--color-border)]' : 'opacity-50'
                  }
                >
                  <td className="py-1.5 pr-3 font-mono">{p.date}</td>
                  <td className="py-1.5 px-3 text-right text-[var(--color-green)]">
                    {p.inflow > 0 ? `+${p.inflow.toFixed(2)}€` : '—'}
                  </td>
                  <td className="py-1.5 px-3 text-right text-[var(--color-red)]">
                    {p.outflow > 0 ? `-${p.outflow.toFixed(2)}€` : '—'}
                  </td>
                  <td className="py-1.5 px-3 text-right font-medium">
                    {p.netFlow !== 0
                      ? (p.netFlow > 0 ? '+' : '') + p.netFlow.toFixed(2) + '€'
                      : '—'}
                  </td>
                  <td className="py-1.5 pl-3 text-right font-semibold">{p.balance.toFixed(2)}€</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Banner variant={result.riskOfOverdraft ? 'warning' : 'success'}>
        {result.humanMessage}
      </Banner>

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
                onClick={() => fetchCommentary(result, balance)}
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

function addDays(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function percentChange(from: number, to: number): number {
  if (from === 0) return 0;
  return Math.round(((to - from) / from) * 100 * 10) / 10;
}
