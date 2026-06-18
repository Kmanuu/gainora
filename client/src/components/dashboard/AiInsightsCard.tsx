// ============================================================================
// AiInsightsCard.tsx — Tarjeta de insights IA en el dashboard
// ============================================================================
// Muestra el análisis nocturno de GainoraAI: score de salud, headline,
// top insights y alerta fiscal si la hay.
// Se auto-refresca al montar. No bloquea el dashboard si la IA falla.
// ============================================================================

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  TrendingUp,
  AlertTriangle,
  Lightbulb,
  Users,
  FileText,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from 'lucide-react';
import { api } from '@/lib/api';

// ---------------------------------------------------------------------------
// Tipos (espejo del servidor)
// ---------------------------------------------------------------------------

type InsightType = 'fiscal' | 'cashflow' | 'clients' | 'invoices' | 'opportunity';
type InsightPriority = 'high' | 'medium' | 'low';

interface NightlyInsight {
  type: InsightType;
  priority: InsightPriority;
  title: string;
  body: string;
  action: string | null;
}

interface FiscalAlert {
  model: '303' | '130' | '347' | '349' | '100';
  daysUntilDeadline: number;
  estimatedAmount: number | null;
  urgency: 'critical' | 'warning' | 'info';
}

interface InsightsResponse {
  headline: string;
  score: number;
  insights: NightlyInsight[];
  fiscalAlert: FiscalAlert | null;
  tomorrowPriority: string;
  isMock: boolean;
  cachedAgo: number;
  error?: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const INSIGHT_ICON: Record<InsightType, React.ComponentType<{ className?: string }>> = {
  fiscal: AlertTriangle,
  cashflow: TrendingUp,
  clients: Users,
  invoices: FileText,
  opportunity: Lightbulb,
};

const INSIGHT_COLOR: Record<InsightPriority, { bg: string; border: string; icon: string }> = {
  high: { bg: 'rgba(255,69,58,0.06)', border: 'rgba(255,69,58,0.18)', icon: '#FF453A' },
  medium: { bg: 'rgba(255,159,10,0.06)', border: 'rgba(255,159,10,0.18)', icon: '#FF9F0A' },
  low: { bg: 'rgba(10,132,255,0.05)', border: 'rgba(10,132,255,0.16)', icon: '#0A84FF' },
};

function scoreColor(score: number): { fg: string; bg: string } {
  if (score >= 80) return { fg: '#30D158', bg: 'rgba(48,209,88,0.12)' };
  if (score >= 60) return { fg: '#FF9F0A', bg: 'rgba(255,159,10,0.12)' };
  return { fg: '#FF453A', bg: 'rgba(255,69,58,0.10)' };
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export default function AiInsightsCard() {
  const navigate = useNavigate();
  const [data, setData] = useState<InsightsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load(invalidate = false) {
    if (invalidate) setRefreshing(true);
    try {
      const res = await api.get<InsightsResponse>(
        `/v1/assistant/insights${invalidate ? '?refresh=1' : ''}`,
      );
      setData(res);
    } catch {
      // Si la IA no está disponible, no rompemos el dashboard
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <div className="rounded-[16px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 animate-pulse">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 rounded-[10px] bg-[rgba(175,82,222,0.10)]" />
          <div className="h-4 w-32 rounded bg-[rgba(0,0,0,0.06)]" />
        </div>
        <div className="h-5 w-3/4 rounded bg-[rgba(0,0,0,0.06)] mb-2" />
        <div className="h-4 w-1/2 rounded bg-[rgba(0,0,0,0.04)]" />
      </div>
    );
  }

  if (!data) return null;

  const colors = scoreColor(data.score);
  const [showAll, setShowAll] = useState(false);
  const visibleInsights = showAll ? data.insights : data.insights.slice(0, 2);

  return (
    <div className="rounded-[16px] border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden animate-fade-up">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 rounded-[10px] inline-flex items-center justify-center text-white shrink-0"
            style={{ background: 'linear-gradient(135deg,#0A84FF 0%,#AF52DE 100%)' }}
          >
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-[14px] font-bold text-[var(--color-text)] leading-none">
              GainoraAI · Tu resumen
            </h3>
            <p className="text-[11px] text-[var(--color-text-tertiary)] mt-0.5">
              {data.isMock
                ? 'Modo demo'
                : `Actualizado hace ${Math.round(data.cachedAgo / 60)} min`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Score pill */}
          <div
            className="px-2.5 py-1 rounded-full text-[12px] font-bold tabular-nums"
            style={{ color: colors.fg, background: colors.bg }}
          >
            {data.score}/100
          </div>
          <button
            onClick={() => load(true)}
            disabled={refreshing}
            className="w-7 h-7 rounded-full text-[var(--color-text-tertiary)] hover:bg-[rgba(0,0,0,0.06)] inline-flex items-center justify-center disabled:opacity-40 transition-all"
            aria-label="Actualizar insights"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Headline */}
      <div className="px-4 pb-3">
        <p className="text-[14.5px] font-semibold text-[var(--color-text)] leading-snug">
          {data.headline}
        </p>
      </div>

      {/* Fiscal alert si hay */}
      {data.fiscalAlert && (
        <div
          className="mx-4 mb-3 flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] border"
          style={{
            background:
              data.fiscalAlert.urgency === 'critical'
                ? 'rgba(255,69,58,0.07)'
                : 'rgba(255,159,10,0.07)',
            borderColor:
              data.fiscalAlert.urgency === 'critical'
                ? 'rgba(255,69,58,0.22)'
                : 'rgba(255,159,10,0.22)',
          }}
        >
          <AlertTriangle
            className="w-4 h-4 shrink-0"
            style={{
              color: data.fiscalAlert.urgency === 'critical' ? '#FF453A' : '#FF9F0A',
            }}
          />
          <p
            className="text-[12.5px] font-medium"
            style={{ color: data.fiscalAlert.urgency === 'critical' ? '#D93025' : '#875500' }}
          >
            Modelo {data.fiscalAlert.model} — plazo en {data.fiscalAlert.daysUntilDeadline} día(s)
          </p>
          <button
            onClick={() => navigate(`/informes/${data.fiscalAlert!.model.toLowerCase()}`)}
            className="ml-auto text-[11.5px] font-medium underline underline-offset-2"
            style={{ color: data.fiscalAlert.urgency === 'critical' ? '#D93025' : '#875500' }}
          >
            Ver
          </button>
        </div>
      )}

      {/* Top insights */}
      {data.insights.length > 0 && (
        <div className="px-4 pb-2 space-y-2">
          {visibleInsights.map((insight, i) => {
            const Icon = INSIGHT_ICON[insight.type];
            const cfg = INSIGHT_COLOR[insight.priority];
            return (
              <div
                key={i}
                className="flex items-start gap-2.5 p-2.5 rounded-[10px] border"
                style={{ background: cfg.bg, borderColor: cfg.border }}
              >
                <div className="w-7 h-7 rounded-[8px] inline-flex items-center justify-center shrink-0 bg-white/50">
                  <span style={{ color: cfg.icon }} className="inline-flex">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12.5px] font-semibold text-[var(--color-text)] leading-none mb-0.5">
                    {insight.title}
                  </p>
                  <p className="text-[11.5px] text-[var(--color-text-secondary)] leading-snug line-clamp-2">
                    {insight.body}
                  </p>
                </div>
                {insight.action && (
                  <ChevronRight className="w-4 h-4 text-[var(--color-text-tertiary)] shrink-0 mt-0.5" />
                )}
              </div>
            );
          })}
          {data.insights.length > 2 && (
            <button
              onClick={() => setShowAll((v) => !v)}
              className="w-full flex items-center justify-center gap-1 py-1 text-[11.5px] font-medium text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)] transition-colors"
            >
              {showAll ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" strokeWidth={2} />
                  Ver menos
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" strokeWidth={2} />
                  {data.insights.length - 2} más
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Mañana prioridad */}
      <div className="border-t border-[var(--color-border)] px-4 py-2.5 mt-1 flex items-center gap-2">
        <span className="text-[11px] text-[var(--color-text-tertiary)] font-semibold uppercase tracking-wider shrink-0">
          Mañana:
        </span>
        <p className="text-[12px] text-[var(--color-text-secondary)] truncate flex-1">
          {data.tomorrowPriority}
        </p>
        <button
          onClick={() => navigate('/asistente')}
          className="shrink-0 flex items-center gap-1 text-[11.5px] font-semibold text-[#BF5AF2] hover:opacity-80 transition-opacity"
        >
          <Sparkles className="w-3 h-3" strokeWidth={2} />
          Chat
        </button>
      </div>
    </div>
  );
}
