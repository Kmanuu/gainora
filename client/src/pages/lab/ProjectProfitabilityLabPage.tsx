import { useMemo, useState, useEffect, useRef } from 'react';
import LabPageShell from './LabPageShell';
import {
  computeProjectProfitability,
  type ProjectProfitabilityInput,
} from '@/lib/insights/projectProfitability';
import { Money } from '@/components/ui/Money';
import KpiTrend from '@/components/ui/KpiTrend';
import Pill from '@/components/ui/Pill';
import Banner from '@/components/ui/Banner';
import { api } from '@/lib/api';
import { Sparkles, RefreshCw } from 'lucide-react';

const PROJECTS: ProjectProfitabilityInput[] = [
  {
    projectId: 'p1',
    projectName: 'Web Acme rediseño',
    clientName: 'Acme S.L.',
    invoices: [
      { amount: 4000, date: '2026-04-15' },
      { amount: 2500, date: '2026-05-15' },
    ],
    timeEntries: [
      { minutes: 60 * 50, internalCostPerHour: 25 },
      { minutes: 60 * 12, internalCostPerHour: 25 },
    ],
    directExpenses: [{ description: 'Stock photos', amount: 200, date: '2026-04-10' }],
    budgetedHours: 60,
  },
  {
    projectId: 'p2',
    projectName: 'App móvil MVP',
    clientName: 'Tech Innovate',
    invoices: [{ amount: 1500, date: '2026-05-01' }],
    timeEntries: [{ minutes: 60 * 80, internalCostPerHour: 30 }],
    directExpenses: [{ description: 'API externa', amount: 150, date: '2026-04-20' }],
    budgetedHours: 50,
  },
  {
    projectId: 'p3',
    projectName: 'Auditoría seguridad',
    clientName: 'StartUp XYZ',
    invoices: [{ amount: 2200, date: '2026-05-10' }],
    timeEntries: [{ minutes: 60 * 20, internalCostPerHour: 35 }],
    directExpenses: [],
    budgetedHours: 25,
  },
];

interface AiCommentary {
  text: string;
  isMock?: boolean;
}

export default function ProjectProfitabilityLabPage() {
  const results = useMemo(() => PROJECTS.map(computeProjectProfitability), []);
  const totalProfit = results.reduce((a, r) => a + r.profit, 0);
  const [commentary, setCommentary] = useState<AiCommentary | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const fetched = useRef(false);

  async function fetchCommentary() {
    setLoadingAi(true);
    try {
      const summary = results
        .map((r) => `${r.projectName}: margen ${r.marginPercent}% (${r.status})`)
        .join('; ');
      const prompt = `Soy autónomo en España con cartera de ${results.length} proyectos.
Beneficio total: ${totalProfit.toFixed(2)}€. Proyectos: ${summary}.
Dame 1-2 recomendaciones concretas para mejorar la rentabilidad de cartera o qué proyecto revisar primero.`;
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
      title="Rentabilidad por proyecto"
      category="Insights"
      description="Calcula la rentabilidad real: ingresos − coste laboral interno − gastos directos. Alerta si el proyecto pierde o supera el presupuesto."
    >
      <KpiTrend
        label="Beneficio total cartera"
        value={<Money value={totalProfit} />}
        trendMeaning={totalProfit >= 0 ? 'good' : 'bad'}
      />

      <div className="space-y-3">
        {results.map((r) => (
          <div
            key={r.projectId}
            className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]"
          >
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="text-[15px] font-semibold">{r.projectName}</h3>
                <p className="text-[12px] text-[var(--color-text-tertiary)]">{r.clientName}</p>
              </div>
              <Pill
                tone={
                  r.status === 'PROFITABLE'
                    ? 'green'
                    : r.status === 'BREAK_EVEN'
                      ? 'orange'
                      : r.status === 'LOSS'
                        ? 'red'
                        : 'gray'
                }
              >
                {r.status}
              </Pill>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[12.5px]">
              <Cell label="Ingresos" value={<Money value={r.revenue} />} />
              <Cell label="Coste horas" value={<Money value={r.laborCost} />} />
              <Cell label="Gastos directos" value={<Money value={r.directExpensesCost} />} />
              <Cell
                label="Beneficio"
                value={<Money value={r.profit} />}
                highlight={r.profit < 0 ? 'red' : 'green'}
              />
              <Cell
                label="Margen"
                value={`${r.marginPercent}%`}
                highlight={r.marginPercent < 0 ? 'red' : r.marginPercent >= 30 ? 'green' : 'orange'}
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[12px] mt-3 pt-3 border-t border-[var(--color-border)]">
              <Cell label="Horas reales" value={`${r.hoursActual}h`} />
              <Cell label="Presupuesto" value={r.hoursBudgeted ? `${r.hoursBudgeted}h` : '—'} />
              <Cell label="Tarifa efectiva" value={<Money value={r.effectiveHourlyRate} />} />
            </div>
            {r.alerts.length > 0 && (
              <div className="mt-3 space-y-1">
                {r.alerts.map((a, i) => (
                  <Banner key={i} variant={r.status === 'LOSS' ? 'danger' : 'warning'}>
                    {a}
                  </Banner>
                ))}
              </div>
            )}
          </div>
        ))}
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

function Cell({
  label,
  value,
  highlight,
}: {
  label: string;
  value: React.ReactNode;
  highlight?: 'red' | 'green' | 'orange';
}) {
  return (
    <div>
      <p className="text-[11px] text-[var(--color-text-tertiary)] uppercase tracking-wider">
        {label}
      </p>
      <p
        className={
          'text-[14px] font-semibold ' +
          (highlight === 'red'
            ? 'text-[var(--color-red)]'
            : highlight === 'green'
              ? 'text-[var(--color-green)]'
              : highlight === 'orange'
                ? 'text-[var(--color-orange)]'
                : 'text-[var(--color-text)]')
        }
      >
        {value}
      </p>
    </div>
  );
}
