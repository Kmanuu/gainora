import { useMemo, useState, useEffect, useRef } from 'react';
import LabPageShell from './LabPageShell';
import { detectSeasonality, type MonthlyHistoryEntry } from '@/lib/insights/seasonalityDetector';
import { Money } from '@/components/ui/Money';
import Banner from '@/components/ui/Banner';
import KpiTrend from '@/components/ui/KpiTrend';
import { api } from '@/lib/api';
import { Sparkles, RefreshCw } from 'lucide-react';

const MONTHS_LABEL = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

// Demo: 24 meses con patrón estacional (Q4 + Marzo altos, Agosto bajo)
const HISTORY: MonthlyHistoryEntry[] = [];
for (const year of [2024, 2025]) {
  for (let i = 1; i <= 12; i++) {
    let mult = 1;
    if ([3, 11, 12].includes(i)) mult = 1.6;
    if ([1, 2].includes(i)) mult = 0.7;
    if (i === 8) mult = 0.3;
    HISTORY.push({ yearMonth: `${year}-${String(i).padStart(2, '0')}`, revenue: 3000 * mult });
  }
}

interface AiCommentary {
  text: string;
  isMock?: boolean;
}

export default function SeasonalityLabPage() {
  const r = useMemo(() => detectSeasonality(HISTORY), []);
  const maxCoef = Math.max(...r.monthlyCoefficients);
  const [commentary, setCommentary] = useState<AiCommentary | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const fetched = useRef(false);

  async function fetchCommentary() {
    setLoadingAi(true);
    try {
      const peak = MONTHS_LABEL[r.peakMonth - 1];
      const trough = MONTHS_LABEL[r.troughMonth - 1];
      const peakCoef = r.monthlyCoefficients[r.peakMonth - 1]!.toFixed(2);
      const troughCoef = r.monthlyCoefficients[r.troughMonth - 1]!.toFixed(2);
      const prompt = `Soy autónomo en España. Análisis de estacionalidad de mi facturación (24 meses histórico).
Pico: ${peak} (×${peakCoef}), valle: ${trough} (×${troughCoef}). Media mensual: ${r.averageMonthlyRevenue.toFixed(0)}€.
${r.hasReliableSignal ? 'Señal estacional fiable.' : 'Señal estacional poco fiable (pocos datos).'}
Dame 1-2 consejos concretos sobre cómo usar este patrón estacional para planificar cashflow o marketing.`;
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
    if (fetched.current) return;
    fetched.current = true;
    fetchCommentary();
  }, []);

  return (
    <LabPageShell
      title="Detector de estacionalidad"
      category="Insights"
      description="Identifica picos y valles en tu facturación mensual histórica para hacer forecast realista (sin esperar Enero como Marzo)."
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <KpiTrend label="Media mensual" value={<Money value={r.averageMonthlyRevenue} />} />
        <KpiTrend
          label="Pico"
          value={`${MONTHS_LABEL[r.peakMonth - 1]} ×${r.monthlyCoefficients[r.peakMonth - 1]!.toFixed(2)}`}
          trendMeaning="good"
        />
        <KpiTrend
          label="Valle"
          value={`${MONTHS_LABEL[r.troughMonth - 1]} ×${r.monthlyCoefficients[r.troughMonth - 1]!.toFixed(2)}`}
          trendMeaning="bad"
        />
      </div>

      <Banner variant={r.hasReliableSignal ? 'success' : 'warning'}>{r.humanMessage}</Banner>

      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
        <h3 className="text-[14px] font-semibold mb-4">Coeficientes mensuales</h3>
        <div className="grid grid-cols-12 gap-2">
          {r.monthlyCoefficients.map((c, i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <div className="w-full bg-[var(--color-surface-alt)] rounded-[4px] h-24 flex items-end overflow-hidden">
                <div
                  className={`w-full ${c >= 1.2 ? 'bg-[var(--color-green,#30D158)]' : c <= 0.8 ? 'bg-[var(--color-red,#FF453A)]' : 'bg-[var(--color-blue,#0A84FF)]'}`}
                  style={{ height: `${(c / maxCoef) * 100}%` }}
                  title={`${MONTHS_LABEL[i]}: ×${c.toFixed(2)}`}
                />
              </div>
              <span className="text-[10px] text-[var(--color-text-tertiary)] font-mono">
                {MONTHS_LABEL[i]}
              </span>
              <span className="text-[10px] font-semibold tabular-nums">×{c.toFixed(2)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
        <h3 className="text-[14px] font-semibold mb-3">Trimestres</h3>
        <div className="grid grid-cols-4 gap-3">
          {r.quarterlyCoefficients.map((c, i) => (
            <div key={i} className="p-3 bg-[var(--color-surface-alt)] rounded-[10px] text-center">
              <p className="text-[12px] text-[var(--color-text-tertiary)] uppercase">Q{i + 1}</p>
              <p
                className={`text-[18px] font-bold tabular-nums ${c >= 1.15 ? 'text-[var(--color-green)]' : c <= 0.85 ? 'text-[var(--color-red)]' : ''}`}
              >
                ×{c.toFixed(2)}
              </p>
            </div>
          ))}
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
                onClick={fetchCommentary}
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
