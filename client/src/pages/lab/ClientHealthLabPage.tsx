import { useMemo, useState, useEffect, useRef } from 'react';
import LabPageShell from './LabPageShell';
import { computeClientHealth, type ClientInvoiceSummary } from '@/lib/insights/clientHealthScore';
import StatusDot from '@/components/ui/StatusDot';
import { Avatar } from '@/components/ui/Avatar';
import ProgressDonut from '@/components/ui/ProgressDonut';
import DescriptionList from '@/components/ui/DescriptionList';
import Pill from '@/components/ui/Pill';
import { api } from '@/lib/api';
import { Sparkles, RefreshCw } from 'lucide-react';

type DemoClient = {
  id: string;
  name: string;
  invoices: ClientInvoiceSummary[];
};

const DEMO_CLIENTS: DemoClient[] = [
  {
    id: 'c1',
    name: 'Acme S.L.',
    invoices: [
      {
        invoiceId: '1',
        issueDate: '2026-01-15',
        dueDate: '2026-02-15',
        paidAt: '2026-02-12',
        amount: 1500,
        badDebt: false,
      },
      {
        invoiceId: '2',
        issueDate: '2026-02-15',
        dueDate: '2026-03-15',
        paidAt: '2026-03-13',
        amount: 1500,
        badDebt: false,
      },
      {
        invoiceId: '3',
        issueDate: '2026-03-15',
        dueDate: '2026-04-15',
        paidAt: '2026-04-15',
        amount: 1500,
        badDebt: false,
      },
      {
        invoiceId: '4',
        issueDate: '2026-04-15',
        dueDate: '2026-05-15',
        paidAt: '2026-05-14',
        amount: 1500,
        badDebt: false,
      },
    ],
  },
  {
    id: 'c2',
    name: 'Tech Innovate SL',
    invoices: [
      {
        invoiceId: '5',
        issueDate: '2026-01-20',
        dueDate: '2026-02-20',
        paidAt: '2026-03-05',
        amount: 800,
        badDebt: false,
      }, // 13 días tarde
      {
        invoiceId: '6',
        issueDate: '2026-03-15',
        dueDate: '2026-04-15',
        paidAt: '2026-05-10',
        amount: 800,
        badDebt: false,
      }, // 25 días tarde
    ],
  },
  {
    id: 'c3',
    name: 'Cliente Problemático SAS',
    invoices: [
      {
        invoiceId: '7',
        issueDate: '2025-12-15',
        dueDate: '2026-01-15',
        paidAt: null,
        amount: 2000,
        badDebt: true,
      },
      {
        invoiceId: '8',
        issueDate: '2026-02-15',
        dueDate: '2026-03-15',
        paidAt: '2026-05-20',
        amount: 1200,
        badDebt: false,
        hadDispute: true,
      },
      {
        invoiceId: '9',
        issueDate: '2026-04-15',
        dueDate: '2026-05-15',
        paidAt: null,
        amount: 1500,
        badDebt: false,
      },
    ],
  },
  {
    id: 'c4',
    name: 'María García (Particular)',
    invoices: [
      {
        invoiceId: '10',
        issueDate: '2026-04-01',
        dueDate: '2026-04-15',
        paidAt: '2026-04-08',
        amount: 350,
        badDebt: false,
      },
    ],
  },
];

interface AiCommentary {
  text: string;
  isMock?: boolean;
}

export default function ClientHealthLabPage() {
  const results = useMemo(
    () =>
      DEMO_CLIENTS.map((c) =>
        computeClientHealth({
          clientId: c.id,
          clientName: c.name,
          invoices: c.invoices,
          topClientYearlyVolume: 6000,
        }),
      ),
    [],
  );
  const [commentary, setCommentary] = useState<AiCommentary | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const fetched = useRef(false);

  async function fetchCommentary() {
    setLoadingAi(true);
    try {
      const redClients = results.filter((r) => r.rating === 'RED').map((r) => r.clientName);
      const summary = results
        .map((r) => `${r.clientName} (score ${r.score}, ${r.rating})`)
        .join('; ');
      const prompt = `Soy autónomo en España y tengo ${results.length} clientes activos.
Resumen de salud: ${summary}.
${redClients.length > 0 ? `Clientes en rojo: ${redClients.join(', ')}.` : 'Ningún cliente en rojo.'}
Dame 1-2 acciones concretas para mejorar la cartera de clientes o gestionar el riesgo de morosidad.`;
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
      title="Salud de clientes"
      category="Insights"
      description="Score 0-100 por cada cliente con 6 señales (pago a tiempo, días retraso, bad debt, frecuencia, volumen, disputas) y recomendaciones."
    >
      <div className="space-y-3">
        {results.map((r) => (
          <div
            key={r.clientId}
            className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]"
          >
            <div className="flex items-start gap-4">
              <Avatar name={r.clientName} size={48} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-1">
                  <h3 className="text-[16px] font-semibold text-[var(--color-text)]">
                    {r.clientName}
                  </h3>
                  <Pill
                    tone={
                      r.rating === 'GREEN'
                        ? 'green'
                        : r.rating === 'YELLOW'
                          ? 'orange'
                          : r.rating === 'RED'
                            ? 'red'
                            : 'gray'
                    }
                    size="sm"
                  >
                    {r.rating}
                  </Pill>
                </div>
                <DescriptionList
                  layout="inline"
                  items={[
                    {
                      label: 'Cobros a tiempo',
                      value: `${(r.signals.onTimeRate * 100).toFixed(0)}%`,
                    },
                    { label: 'Retraso medio', value: `${r.signals.avgDaysLate} d` },
                    { label: 'Bad debt', value: `${(r.signals.badDebtRate * 100).toFixed(0)}%` },
                    { label: 'Frecuencia', value: r.signals.frequencyScore.toFixed(2) },
                    { label: 'Disputas', value: `${(r.signals.disputeRate * 100).toFixed(0)}%` },
                  ]}
                />
                {r.recommendations.length > 0 && (
                  <ul className="mt-3 space-y-1">
                    {r.recommendations.map((rec, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 text-[12.5px] text-[var(--color-text-secondary)]"
                      >
                        <span className="text-[var(--color-blue)] mt-1">•</span>
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="shrink-0">
                <ProgressDonut
                  value={r.score}
                  max={100}
                  showPercent
                  size={92}
                  centerSubLabel="Score"
                />
              </div>
            </div>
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
