// ============================================================================
// TaxExplainerPanel.tsx — Narración IA del resumen fiscal trimestral
// ============================================================================
// Muestra la explicación en lenguaje natural generada por GainoraAI para los
// Modelos 303 y 130. Se carga lazy (solo cuando el usuario lo solicita) para
// no consumir tokens innecesariamente.
// ============================================================================

import { useState } from 'react';
import {
  Sparkles,
  Info,
  AlertTriangle,
  CheckCircle,
  Zap,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { api } from '@/lib/api';

interface ExplainerSection {
  section: string;
  title: string;
  body: string;
  tone: 'info' | 'warning' | 'success' | 'action';
}

interface TaxExplanation {
  quarterLabel: string;
  sections: ExplainerSection[];
  keyTakeaway: string;
  nextAction: string;
  isMock: boolean;
}

const TONE_STYLE = {
  info: {
    bg: 'rgba(10,132,255,0.05)',
    border: 'rgba(10,132,255,0.16)',
    icon: '#0A84FF',
    Icon: Info,
  },
  warning: {
    bg: 'rgba(255,159,10,0.07)',
    border: 'rgba(255,159,10,0.22)',
    icon: '#FF9F0A',
    Icon: AlertTriangle,
  },
  success: {
    bg: 'rgba(48,209,88,0.06)',
    border: 'rgba(48,209,88,0.18)',
    icon: '#30D158',
    Icon: CheckCircle,
  },
  action: {
    bg: 'rgba(175,82,222,0.06)',
    border: 'rgba(175,82,222,0.18)',
    icon: '#AF52DE',
    Icon: Zap,
  },
};

interface Props {
  year?: number;
  quarter?: number;
}

export default function TaxExplainerPanel({ year, quarter }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<TaxExplanation | null>(null);
  const [error, setError] = useState<string | null>(null);

  const now = new Date();
  const currentYear = year ?? now.getFullYear();
  const currentQuarter = quarter ?? Math.floor(now.getMonth() / 3) + 1;

  async function load() {
    if (data) {
      setExpanded((e) => !e);
      return;
    }
    setExpanded(true);
    setLoading(true);
    setError(null);
    try {
      const result = await api.get<TaxExplanation>(
        `/v1/assistant/tax-explain?year=${currentYear}&quarter=${currentQuarter}`,
      );
      setData(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
      {/* Header button */}
      <button
        onClick={load}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-[rgba(0,0,0,0.02)] transition-colors text-left"
      >
        <div className="flex items-center gap-2.5">
          <div
            className="w-7 h-7 rounded-[8px] inline-flex items-center justify-center shrink-0 text-white"
            style={{ background: 'linear-gradient(135deg,#0A84FF 0%,#AF52DE 100%)' }}
          >
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <div>
            <p className="text-[13.5px] font-bold text-[var(--color-text)] leading-none">
              GainoraAI — Explica este trimestre
            </p>
            <p className="text-[11px] text-[var(--color-text-tertiary)] mt-0.5">
              {data
                ? `${data.quarterLabel} · análisis listo`
                : 'Entiende los números del 303 y 130 en lenguaje claro'}
            </p>
          </div>
        </div>
        {loading ? (
          <div className="w-4 h-4 border-2 border-[rgba(10,132,255,0.3)] border-t-[#0A84FF] rounded-full animate-spin" />
        ) : expanded ? (
          <ChevronUp className="w-4 h-4 text-[var(--color-text-tertiary)]" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[var(--color-text-tertiary)]" />
        )}
      </button>

      {/* Content */}
      {expanded && (
        <div className="px-4 pb-4 border-t border-[var(--color-border)]">
          {error && (
            <p className="text-[12px] text-[var(--color-text-secondary)] py-3">
              No se pudo cargar la explicación. Inténtalo de nuevo.
            </p>
          )}

          {loading && (
            <div className="py-4 space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 rounded-[10px] bg-[rgba(0,0,0,0.04)] animate-pulse" />
              ))}
            </div>
          )}

          {data && !loading && (
            <div className="pt-3 space-y-2.5">
              {/* Sections */}
              {data.sections.map((s, i) => {
                const cfg = TONE_STYLE[s.tone];
                const Icon = cfg.Icon;
                return (
                  <div
                    key={i}
                    className="rounded-[10px] border p-3"
                    style={{ background: cfg.bg, borderColor: cfg.border }}
                  >
                    <div className="flex items-start gap-2">
                      <Icon className="w-4 h-4 shrink-0 mt-0.5" style={{ color: cfg.icon }} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[12.5px] font-semibold text-[var(--color-text)] leading-none mb-1">
                          {s.title}
                        </p>
                        <p className="text-[12px] text-[var(--color-text-secondary)] leading-relaxed">
                          {s.body.replace(/\*\*/g, '')}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Key takeaway */}
              <div className="rounded-[10px] border border-[rgba(10,132,255,0.20)] bg-[rgba(10,132,255,0.05)] px-3 py-2.5 flex items-start gap-2">
                <Sparkles className="w-3.5 h-3.5 text-[#0A84FF] shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11.5px] font-semibold text-[#003D80] uppercase tracking-wide leading-none mb-0.5">
                    Clave del trimestre
                  </p>
                  <p className="text-[12px] text-[var(--color-text)] leading-snug">
                    {data.keyTakeaway}
                  </p>
                </div>
              </div>

              {/* Next action */}
              <div className="pt-1 flex items-center gap-1.5">
                <Zap className="w-3 h-3 text-[var(--color-text-tertiary)] shrink-0" />
                <p className="text-[11.5px] text-[var(--color-text-secondary)]">
                  <span className="font-semibold text-[var(--color-text)]">Próximo paso: </span>
                  {data.nextAction}
                </p>
              </div>

              {data.isMock && (
                <p className="text-[10.5px] text-[var(--color-text-tertiary)] pt-1">
                  ⚙️ Modo demo — análisis basado en lógica estática. Activa Gemini para
                  explicaciones personalizadas.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
