import { useState, useMemo, useEffect, useRef } from 'react';
import LabPageShell from './LabPageShell';
import { calculateModelo100 } from '@/lib/insights/modelo100Calc';
import NumberInput from '@/components/ui/NumberInput';
import { Money } from '@/components/ui/Money';
import Banner from '@/components/ui/Banner';
import DescriptionList from '@/components/ui/DescriptionList';
import KpiTrend from '@/components/ui/KpiTrend';
import { api } from '@/lib/api';
import { Sparkles, RefreshCw } from 'lucide-react';

interface AiCommentary {
  text: string;
  isMock?: boolean;
}

export default function Modelo100LabPage() {
  const [gross, setGross] = useState(45000);
  const [expenses, setExpenses] = useState(8000);
  const [retentions, setRetentions] = useState(2500);
  const [payments, setPayments] = useState(0);
  const [children, setChildren] = useState(0);
  const [age, setAge] = useState(35);
  const [commentary, setCommentary] = useState<AiCommentary | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const result = useMemo(
    () =>
      calculateModelo100({
        grossIncome: gross,
        deductibleExpenses: expenses,
        withholdingsReceived: retentions,
        paymentsOnAccount: payments,
        numChildren: children,
        ageYears: age,
      }),
    [gross, expenses, retentions, payments, children, age],
  );

  async function fetchCommentary(r: ReturnType<typeof calculateModelo100>) {
    setLoadingAi(true);
    try {
      const prompt = `Soy autónomo en España. Calculé mi Modelo 100 (IRPF anual 2026).
Resultado: ${r.outcome === 'TO_PAY' ? `a pagar ${r.differential.toFixed(2)}€` : r.outcome === 'TO_REFUND' ? `a devolver ${Math.abs(r.differential).toFixed(2)}€` : 'resultado neutro'}.
Tipo efectivo ${(r.effectiveRate * 100).toFixed(2)}%, tipo marginal ${(r.marginalRate * 100).toFixed(0)}%, rendimiento neto ${r.netIncome.toFixed(2)}€.
Dame 1-2 consejos accionables para optimizar mi IRPF el próximo año o reducir la cuota a pagar.`;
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
      fetchCommentary(result);
    }, 800);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [result.differential, result.effectiveRate]);

  return (
    <LabPageShell
      title="Modelo 100 IRPF — Calculadora"
      category="Fiscal"
      description="Estimación anual IRPF para autónomo en estimación directa simplificada. 6 tramos progresivos 2026 + mínimos personales y familiares."
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] space-y-3">
          <h3 className="text-[14px] font-semibold mb-2">Tus datos del año</h3>
          {(
            [
              ['Ingresos brutos', gross, setGross, '€'],
              ['Gastos deducibles', expenses, setExpenses, '€'],
              ['Retenciones recibidas', retentions, setRetentions, '€'],
              ['Pagos 130 acumulados', payments, setPayments, '€'],
              ['Número de hijos', children, setChildren, ''],
              ['Edad', age, setAge, 'años'],
            ] as [string, number, (v: number) => void, string][]
          ).map(([label, val, setter, suffix]) => (
            <div key={label as string} className="flex items-center justify-between gap-3">
              <span className="text-[13px] text-[var(--color-text-secondary)]">{label}</span>
              <NumberInput
                value={val as number}
                onChange={setter as (v: number) => void}
                min={0}
                step={label === 'Número de hijos' || label === 'Edad' ? 1 : 100}
                decimals={label === 'Número de hijos' || label === 'Edad' ? 0 : 2}
                suffix={(suffix as string) || undefined}
              />
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <KpiTrend
            label={
              result.outcome === 'TO_PAY'
                ? 'A pagar'
                : result.outcome === 'TO_REFUND'
                  ? 'A devolver'
                  : 'Neutral'
            }
            value={<Money value={Math.abs(result.differential)} />}
            trendMeaning={result.outcome === 'TO_REFUND' ? 'good' : 'bad'}
          />
          <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
            <h3 className="text-[14px] font-semibold mb-3">Desglose</h3>
            <DescriptionList
              layout="inline"
              items={[
                { label: 'Rendimiento neto', value: <Money value={result.netIncome} /> },
                {
                  label: 'Mínimos personales/familiares',
                  value: <Money value={result.personalAllowance} />,
                },
                { label: 'Base liquidable', value: <Money value={result.taxableBase} /> },
                { label: 'Cuota íntegra', value: <Money value={result.grossTaxLiability} /> },
                {
                  label: 'Tipo medio efectivo',
                  value: `${(result.effectiveRate * 100).toFixed(2)}%`,
                },
                { label: 'Tipo marginal', value: `${(result.marginalRate * 100).toFixed(0)}%` },
              ]}
            />
          </div>
          <Banner
            variant={
              result.outcome === 'TO_REFUND'
                ? 'success'
                : result.outcome === 'TO_PAY'
                  ? 'warning'
                  : 'info'
            }
          >
            {result.humanMessage}
          </Banner>
        </div>
      </div>

      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
        <h3 className="text-[14px] font-semibold mb-3">Tramos aplicados</h3>
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-[var(--color-text-tertiary)] border-b border-[var(--color-border)]">
              <th className="py-2">Tramo (€)</th>
              <th className="py-2 text-right">Tipo</th>
              <th className="py-2 text-right">Base tramo</th>
              <th className="py-2 text-right">Cuota tramo</th>
            </tr>
          </thead>
          <tbody>
            {result.bracketBreakdown.map((b, i) => (
              <tr key={i} className="border-b border-[var(--color-border)]">
                <td className="py-2 font-mono">
                  {b.from.toFixed(0)} – {b.to.toFixed(0)}
                </td>
                <td className="py-2 text-right">{(b.rate * 100).toFixed(0)}%</td>
                <td className="py-2 text-right">
                  <Money value={b.base} />
                </td>
                <td className="py-2 text-right font-semibold">
                  <Money value={b.quota} />
                </td>
              </tr>
            ))}
            {result.bracketBreakdown.length === 0 && (
              <tr>
                <td colSpan={4} className="py-3 text-center text-[var(--color-text-tertiary)]">
                  Base liquidable 0 — sin tramos aplicables.
                </td>
              </tr>
            )}
          </tbody>
        </table>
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
                onClick={() => fetchCommentary(result)}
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
