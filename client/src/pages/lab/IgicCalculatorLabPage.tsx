import { useMemo, useState, useEffect, useRef } from 'react';
import LabPageShell from './LabPageShell';
import { calculateIgic, VALID_IGIC_RATES, type IgicRate } from '@/lib/insights/igicCalculator';
import NumberInput from '@/components/ui/NumberInput';
import { Money } from '@/components/ui/Money';
import KpiTrend from '@/components/ui/KpiTrend';
import Banner from '@/components/ui/Banner';
import { api } from '@/lib/api';
import { Sparkles, RefreshCw } from 'lucide-react';

interface DemoLine {
  id: string;
  base: number;
  rate: IgicRate;
  kind: 'CHARGED' | 'PAID';
}
interface AiCommentary {
  text: string;
  isMock?: boolean;
}

export default function IgicCalculatorLabPage() {
  const [lines, setLines] = useState<DemoLine[]>([
    { id: '1', base: 1000, rate: 7, kind: 'CHARGED' },
    { id: '2', base: 500, rate: 15, kind: 'CHARGED' },
    { id: '3', base: 200, rate: 7, kind: 'PAID' },
  ]);

  const [commentary, setCommentary] = useState<AiCommentary | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const result = useMemo(
    () =>
      calculateIgic({
        charged: lines
          .filter((l) => l.kind === 'CHARGED')
          .map((l) => ({ base: l.base, rate: l.rate })),
        paid: lines.filter((l) => l.kind === 'PAID').map((l) => ({ base: l.base, rate: l.rate })),
      }),
    [lines],
  );

  async function fetchCommentary(r: ReturnType<typeof calculateIgic>) {
    setLoadingAi(true);
    try {
      const prompt = `Soy autónomo en Canarias y he calculado mi IGIC (Modelo 420).
IGIC repercutido: ${r.totalChargedQuota.toFixed(2)}€, soportado: ${r.totalPaidQuota.toFixed(2)}€, cuota diferencial: ${r.net > 0 ? 'a pagar' : 'a devolver'} ${Math.abs(r.net).toFixed(2)}€.
Dame 1-2 apuntes sobre cómo optimizar el IGIC o qué aspectos del Modelo 420 debo vigilar.`;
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
  }, [result.net]);

  function update(id: string, patch: Partial<DemoLine>) {
    setLines((xs) => xs.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  }
  function add() {
    setLines((xs) => [...xs, { id: `${Date.now()}`, base: 100, rate: 7, kind: 'CHARGED' }]);
  }
  function remove(id: string) {
    setLines((xs) => xs.filter((l) => l.id !== id));
  }

  return (
    <LabPageShell
      title="Calculadora IGIC Canarias"
      category="Fiscal"
      description="Aplica los 6 tipos IGIC vigentes (0%, 3%, 7%, 9.5%, 15%, 20%) y calcula la cuota diferencial para el Modelo 420."
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <KpiTrend label="IGIC repercutido" value={<Money value={result.totalChargedQuota} />} />
        <KpiTrend label="IGIC soportado" value={<Money value={result.totalPaidQuota} />} />
        <KpiTrend
          label="A pagar/devolver"
          value={<Money value={result.net} />}
          trendMeaning={result.net > 0 ? 'bad' : 'good'}
        />
      </div>

      <Banner variant={result.net > 0 ? 'warning' : result.net < 0 ? 'success' : 'info'}>
        {result.humanMessage}
      </Banner>

      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[14px] font-semibold">Líneas (editable)</h3>
          <button onClick={add} className="text-[12.5px] text-[var(--color-blue)] hover:underline">
            + añadir línea
          </button>
        </div>
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-[var(--color-text-tertiary)] border-b border-[var(--color-border)]">
              <th className="py-2 pr-2">Tipo</th>
              <th className="py-2 pr-2">Base</th>
              <th className="py-2 pr-2">Tipo IGIC</th>
              <th className="py-2 pr-2 text-right">Cuota</th>
              <th className="py-2"></th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.id} className="border-b border-[var(--color-border)]">
                <td className="py-2 pr-2">
                  <select
                    value={l.kind}
                    onChange={(e) => update(l.id, { kind: e.target.value as 'CHARGED' | 'PAID' })}
                    className="h-7 px-2 text-[12px] border border-[var(--color-border-medium)] rounded-[6px]"
                  >
                    <option value="CHARGED">Repercutido</option>
                    <option value="PAID">Soportado</option>
                  </select>
                </td>
                <td className="py-2 pr-2">
                  <NumberInput
                    value={l.base}
                    onChange={(v) => update(l.id, { base: v })}
                    min={0}
                    step={50}
                    decimals={2}
                    size="sm"
                    showSteppers={false}
                  />
                </td>
                <td className="py-2 pr-2">
                  <select
                    value={l.rate}
                    onChange={(e) => update(l.id, { rate: Number(e.target.value) as IgicRate })}
                    className="h-8 px-2 text-[12px] border border-[var(--color-border-medium)] rounded-[6px]"
                  >
                    {VALID_IGIC_RATES.map((r) => (
                      <option key={r} value={r}>
                        {r}%
                      </option>
                    ))}
                  </select>
                </td>
                <td className="py-2 pr-2 text-right font-mono">
                  {((l.base * l.rate) / 100).toFixed(2)} €
                </td>
                <td className="py-2 text-right">
                  <button
                    onClick={() => remove(l.id)}
                    className="text-[var(--color-text-tertiary)] hover:text-[var(--color-red)]"
                  >
                    ×
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {result.breakdown.length > 0 && (
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
          <h3 className="text-[14px] font-semibold mb-3">Desglose por tipo</h3>
          <table className="w-full text-[13px]">
            <thead>
              <tr className="text-left text-[var(--color-text-tertiary)] border-b border-[var(--color-border)]">
                <th className="py-2 pr-3">Tipo</th>
                <th className="py-2 pr-3 text-right">Base rep.</th>
                <th className="py-2 pr-3 text-right">Cuota rep.</th>
                <th className="py-2 pr-3 text-right">Base sop.</th>
                <th className="py-2 text-right">Cuota sop.</th>
              </tr>
            </thead>
            <tbody>
              {result.breakdown.map((b) => (
                <tr key={b.rate} className="border-b border-[var(--color-border)]">
                  <td className="py-2 pr-3 font-mono">{b.rate}%</td>
                  <td className="py-2 pr-3 text-right">
                    <Money value={b.chargedBase} />
                  </td>
                  <td className="py-2 pr-3 text-right font-semibold">
                    <Money value={b.chargedQuota} />
                  </td>
                  <td className="py-2 pr-3 text-right">
                    <Money value={b.paidBase} />
                  </td>
                  <td className="py-2 text-right font-semibold">
                    <Money value={b.paidQuota} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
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
