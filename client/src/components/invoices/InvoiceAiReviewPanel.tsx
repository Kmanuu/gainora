// ============================================================================
// InvoiceAiReviewPanel.tsx — Panel de revisión IA de facturas borrador
// ============================================================================
// Se añade dentro del modal "Nueva factura", entre los totales y las notas.
// El usuario puede pulsarlo para revisar la factura antes de emitirla.
// Muestra: errores (rojo), advertencias (ámbar), info (azul), ok (verde).
// ============================================================================

import { useState } from 'react';
import {
  Sparkles,
  AlertTriangle,
  XCircle,
  Info,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

type TaxRegime = 'NATIONAL' | 'EU_INTRA' | 'NON_EU';
type ReviewSeverity = 'ok' | 'warning' | 'error';
type IssueSeverity = 'info' | 'warning' | 'error';

interface ReviewIssue {
  code: string;
  severity: IssueSeverity;
  field: string | null;
  message: string;
  suggestion: string;
}

interface ReviewResult {
  severity: ReviewSeverity;
  issues: ReviewIssue[];
  summary: string;
  isMock: boolean;
}

interface LineDraft {
  description: string;
  quantity: string;
  unitPrice: string;
  vatRate: string;
  irpfRate: string;
  discount?: string;
}

interface Props {
  clientName?: string;
  clientTaxId?: string | null;
  clientTaxRegime: TaxRegime;
  clientHasSurcharge?: boolean;
  issueDate: string;
  dueDate?: string;
  lines: LineDraft[];
  totals: {
    subtotalNet: number;
    totalVat: number;
    totalIrpf: number;
  };
  totalGross: number;
}

// ---------------------------------------------------------------------------
// Configuración visual por severidad
// ---------------------------------------------------------------------------

const SEVERITY_CONFIG: Record<
  IssueSeverity,
  {
    icon: React.ComponentType<{ className?: string; style?: React.CSSProperties; strokeWidth?: number | string }>;
    bg: string;
    border: string;
    textColor: string;
    iconColor: string;
  }
> = {
  error: {
    icon: XCircle,
    bg: 'rgba(255,69,58,0.06)',
    border: 'rgba(255,69,58,0.20)',
    textColor: '#D93025',
    iconColor: '#FF453A',
  },
  warning: {
    icon: AlertTriangle,
    bg: 'rgba(255,159,10,0.06)',
    border: 'rgba(255,159,10,0.22)',
    textColor: '#875500',
    iconColor: '#FF9F0A',
  },
  info: {
    icon: Info,
    bg: 'rgba(10,132,255,0.05)',
    border: 'rgba(10,132,255,0.18)',
    textColor: '#0A5CC9',
    iconColor: '#0A84FF',
  },
};

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export default function InvoiceAiReviewPanel({
  clientName,
  clientTaxId,
  clientTaxRegime,
  clientHasSurcharge,
  issueDate,
  dueDate,
  lines,
  totals,
  totalGross,
}: Props) {
  const [result, setResult] = useState<ReviewResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dismissed, setDismissed] = useState(false);
  const [expandedIssue, setExpandedIssue] = useState<string | null>(null);

  async function runReview() {
    setLoading(true);
    setError('');
    setDismissed(false);

    const validLines = lines
      .filter((l) => l.description.trim() && parseFloat(l.unitPrice) > 0)
      .map((l) => ({
        description: l.description.trim(),
        quantity: parseFloat(l.quantity) || 1,
        unitPrice: parseFloat(l.unitPrice) || 0,
        vatRate: parseFloat(l.vatRate) || 21,
        irpfRate: parseFloat(l.irpfRate) || 0,
        discount: parseFloat(l.discount ?? '0') || 0,
      }));

    if (validLines.length === 0) {
      setError('Añade al menos una línea para revisar la factura.');
      setLoading(false);
      return;
    }

    try {
      const res = await api.post<ReviewResult>('/v1/assistant/review-invoice', {
        clientName,
        clientTaxId: clientTaxId ?? undefined,
        clientTaxRegime,
        clientHasSurcharge: clientHasSurcharge ?? false,
        issueDate,
        dueDate: dueDate || undefined,
        lines: validLines,
        subtotalNet: totals.subtotalNet,
        totalVat: totals.totalVat,
        totalIrpf: totals.totalIrpf,
        totalGross,
      });
      setResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al revisar la factura');
    } finally {
      setLoading(false);
    }
  }

  // Si el usuario descartó el resultado, solo mostramos el botón
  if (dismissed || (!result && !error)) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={runReview}
          disabled={loading}
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#AF52DE] hover:text-[#9B3FCA] disabled:opacity-40 transition-colors"
        >
          {loading ? (
            <>
              <span className="w-3.5 h-3.5 rounded-full border-2 border-[#AF52DE] border-t-transparent animate-spin" />
              Revisando…
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" strokeWidth={2} />
              Revisar con IA
            </>
          )}
        </button>
        {dismissed && result && (
          <span className="text-[11px] text-[var(--color-text-tertiary)]">
            (revisión anterior descartada)
          </span>
        )}
      </div>
    );
  }

  // Error de la llamada API
  if (error) {
    return (
      <div className="flex items-center justify-between rounded-[10px] px-3 py-2 bg-[rgba(255,69,58,0.06)] border border-[rgba(255,69,58,0.18)]">
        <p className="text-[12.5px] text-[#D93025]">{error}</p>
        <button
          type="button"
          onClick={() => setError('')}
          className="w-5 h-5 text-[#FF453A] opacity-60 hover:opacity-100 transition-opacity"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  if (!result) return null;

  const summaryColor =
    result.severity === 'error' ? '#D93025' : result.severity === 'warning' ? '#875500' : '#1A8A42';

  const SummaryIcon =
    result.severity === 'error'
      ? XCircle
      : result.severity === 'warning'
        ? AlertTriangle
        : CheckCircle2;

  const summaryIconColor =
    result.severity === 'error' ? '#FF453A' : result.severity === 'warning' ? '#FF9F0A' : '#30D158';

  return (
    <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-alt,#F5F5F7)] p-3 space-y-2">
      {/* Header de la revisión */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#AF52DE] shrink-0" strokeWidth={2} />
          <span className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)]">
            Revisión IA
          </span>
          {result.isMock && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[rgba(0,0,0,0.06)] text-[var(--color-text-tertiary)]">
              demo
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={runReview}
            disabled={loading}
            className="text-[11px] text-[var(--color-blue)] hover:underline disabled:opacity-40"
          >
            {loading ? 'Revisando…' : 'Revisar de nuevo'}
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="w-4 h-4 text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)] transition-colors"
            aria-label="Cerrar revisión"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Resumen */}
      <div className="flex items-center gap-1.5">
        <SummaryIcon
          className="w-4 h-4 shrink-0"
          style={{ color: summaryIconColor }}
          strokeWidth={2}
        />
        <p className="text-[13px] font-medium" style={{ color: summaryColor }}>
          {result.summary}
        </p>
      </div>

      {/* Issues */}
      {result.issues.length > 0 && (
        <div className="space-y-1.5 mt-1">
          {result.issues.map((issue) => {
            const cfg = SEVERITY_CONFIG[issue.severity];
            const Icon = cfg.icon;
            const isExpanded = expandedIssue === issue.code;

            return (
              <div
                key={issue.code}
                className="rounded-[10px] border overflow-hidden"
                style={{ background: cfg.bg, borderColor: cfg.border }}
              >
                <button
                  type="button"
                  onClick={() => setExpandedIssue(isExpanded ? null : issue.code)}
                  className="w-full flex items-start gap-2 px-3 py-2 text-left"
                >
                  <Icon
                    className="w-3.5 h-3.5 shrink-0 mt-0.5"
                    style={{ color: cfg.iconColor }}
                    strokeWidth={2}
                  />
                  <p className="flex-1 text-[12.5px] leading-snug" style={{ color: cfg.textColor }}>
                    {issue.message}
                  </p>
                  {isExpanded ? (
                    <ChevronUp
                      className="w-3.5 h-3.5 shrink-0 opacity-50"
                      style={{ color: cfg.textColor }}
                    />
                  ) : (
                    <ChevronDown
                      className="w-3.5 h-3.5 shrink-0 opacity-50"
                      style={{ color: cfg.textColor }}
                    />
                  )}
                </button>
                {isExpanded && (
                  <div
                    className="px-3 pb-2.5 pt-0 text-[11.5px] leading-relaxed border-t"
                    style={{ color: cfg.textColor, borderColor: cfg.border, opacity: 0.9 }}
                  >
                    {issue.suggestion}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
