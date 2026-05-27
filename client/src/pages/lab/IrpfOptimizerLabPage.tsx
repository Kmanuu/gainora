import { useState, useMemo, useEffect, useRef } from 'react';
import LabPageShell from './LabPageShell';
import { optimizeIrpf } from '@/lib/insights/irpfOptimizer';
import NumberInput from '@/components/ui/NumberInput';
import { Money } from '@/components/ui/Money';
import Pill from '@/components/ui/Pill';
import KpiTrend from '@/components/ui/KpiTrend';
import { api } from '@/lib/api';
import { Sparkles, RefreshCw } from 'lucide-react';

const CAT_ICONS: Record<string, string> = {
  PENSION: '🏦',
  TIMING: '⏱',
  EXPENSE: '🛒',
  DONATION: '❤️',
  OTHER: '✨',
};

interface AiCommentary {
  narrative: string;
  isMock: boolean;
}

export default function IrpfOptimizerLabPage() {
  const today = new Date().toISOString().slice(0, 10);
  const [netIncome, setNetIncome] = useState(35000);
  const [pension, setPension] = useState(0);
  const [donations, setDonations] = useState(0);
  const [commentary, setCommentary] = useState<AiCommentary | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const result = useMemo(
    () =>
      optimizeIrpf({
        projectedNetIncome: netIncome,
        today,
        pensionPlanContribution: pension,
        donationsThisYear: donations,
      }),
    [netIncome, today, pension, donations],
  );

  async function fetchCommentary() {
    setLoadingAi(true);
    try {
      const top = result.suggestions[0];
      const prompt = `Analiza este escenario IRPF para un autónomo español en 2026: rendimiento neto ${netIncome}€, tipo marginal ${(result.marginalRate * 100).toFixed(0)}%, ahorro potencial ${result.totalPotentialSaving.toFixed(0)}€. Acción prioritaria: "${top?.title ?? 'ninguna'}". Da UN consejo accionable en máximo 2 frases, en español, tono práctico y directo.`;
      const res = await api.post<{ text: string; isMock: boolean }>('/v1/assistant/chat', {
        messages: [{ role: 'user', content: prompt }],
        stream: false,
      });
      setCommentary({ narrative: res.text, isMock: res.isMock });
    } catch {
      // silently skip
    } finally {
      setLoadingAi(false);
    }
  }

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      fetchCommentary();
    }, 800);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [netIncome, pension, donations]);

  return (
    <LabPageShell
      title="Optimizador IRPF fin de año"
      category="Fiscal"
      description="Sugiere acciones legales para reducir tu factura IRPF antes del 31 de diciembre."
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] space-y-3">
          <h3 className="text-[14px] font-semibold">Tu estado al cierre</h3>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Rendimiento neto previsto
            </label>
            <NumberInput
              value={netIncome}
              onChange={setNetIncome}
              min={0}
              step={1000}
              decimals={2}
              suffix="€"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Aportado a plan pensiones (este año)
            </label>
            <NumberInput
              value={pension}
              onChange={setPension}
              min={0}
              max={1500}
              step={100}
              decimals={2}
              suffix="€"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Donativos realizados
            </label>
            <NumberInput
              value={donations}
              onChange={setDonations}
              min={0}
              step={25}
              decimals={2}
              suffix="€"
            />
          </div>
        </div>

        <div className="space-y-3">
          <KpiTrend label="Tipo marginal" value={`${(result.marginalRate * 100).toFixed(0)}%`} />
          <KpiTrend
            label="Ahorro potencial total"
            value={<Money value={result.totalPotentialSaving} />}
            trendMeaning="good"
            icon={<Sparkles className="w-4 h-4" />}
          />
        </div>
      </div>

      {/* GainoraAI commentary */}
      <div className="rounded-[14px] border border-[rgba(175,82,222,0.22)] bg-[rgba(175,82,222,0.04)] p-4 flex items-start gap-3">
        <div
          className="w-8 h-8 rounded-[10px] inline-flex items-center justify-center shrink-0 text-white"
          style={{ background: 'linear-gradient(135deg,#0A84FF 0%,#AF52DE 100%)' }}
        >
          <Sparkles className="w-4 h-4" strokeWidth={2} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <p className="text-[12px] font-semibold text-[rgba(175,82,222,0.9)] uppercase tracking-wider">
              GainoraAI
            </p>
            {commentary?.isMock && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[rgba(0,0,0,0.06)] text-[var(--color-text-tertiary)]">
                demo
              </span>
            )}
            {loadingAi && (
              <RefreshCw className="w-3 h-3 text-[rgba(175,82,222,0.5)] animate-spin" />
            )}
          </div>
          {loadingAi && !commentary ? (
            <div className="space-y-1.5">
              <div className="h-3 w-3/4 rounded bg-[rgba(175,82,222,0.10)]" />
              <div className="h-3 w-1/2 rounded bg-[rgba(175,82,222,0.07)]" />
            </div>
          ) : commentary ? (
            <p className="text-[13.5px] text-[var(--color-text-secondary)] leading-relaxed">
              {commentary.narrative}
            </p>
          ) : (
            <p className="text-[13px] text-[var(--color-text-tertiary)] italic">
              Ajusta los valores para recibir un análisis personalizado.
            </p>
          )}
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-[14px] font-semibold">Sugerencias ordenadas por ahorro</h3>
        {result.suggestions.map((s) => (
          <div
            key={s.id}
            className="p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] flex items-start gap-3"
          >
            <span className="text-[28px] shrink-0">{CAT_ICONS[s.category] ?? '✨'}</span>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h4 className="text-[14px] font-semibold">{s.title}</h4>
                <Pill
                  tone={s.priority === 1 ? 'red' : s.priority === 2 ? 'orange' : 'gray'}
                  size="sm"
                >
                  Prio {s.priority}
                </Pill>
                <Pill tone="gray" size="sm">
                  {s.category}
                </Pill>
              </div>
              <p className="text-[13px] text-[var(--color-text-secondary)] mb-1.5">
                {s.description}
              </p>
              <p className="text-[13px] font-semibold text-[var(--color-green,#30D158)]">
                Ahorro estimado: <Money value={s.estimatedSaving} />
              </p>
            </div>
          </div>
        ))}
      </div>
    </LabPageShell>
  );
}
