// ============================================================================
// FiscalCalculatorsBlock.tsx — Calculadoras fiscales integradas en Informes
// ============================================================================
// Bloque con 4 calculadoras del Lab integradas directamente, sin tabs
// pesados — cada una en su Card colapsable con datos prellenados.
// ============================================================================

import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calculator, LineChart, Sparkles, Download, ChevronRight } from 'lucide-react';
import { calculateModelo100 } from '@/lib/insights/modelo100Calc';
import { optimizeIrpf } from '@/lib/insights/irpfOptimizer';
import { fiscalDeadlinesToIcs } from '@/lib/insights/icsCalendarExport';
import { getFiscalDeadlines } from '@/lib/insights/fiscalCalendar';

interface Props {
  /** Ingresos brutos del año en curso (de los datos reales del dashboard). */
  projectedYearlyIncome: number;
  /** Gastos deducibles del año en curso. */
  projectedYearlyExpenses: number;
}

function fmtEur(n: number): string {
  return n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
}

export default function FiscalCalculatorsBlock({
  projectedYearlyIncome,
  projectedYearlyExpenses,
}: Props) {
  const navigate = useNavigate();

  const m100 = useMemo(
    () =>
      calculateModelo100({
        grossIncome: projectedYearlyIncome,
        deductibleExpenses: projectedYearlyExpenses,
        withholdingsReceived: 0,
        paymentsOnAccount: 0,
      }),
    [projectedYearlyIncome, projectedYearlyExpenses],
  );

  const today = new Date().toISOString().slice(0, 10);
  const irpfOpt = useMemo(
    () =>
      optimizeIrpf({
        projectedNetIncome: projectedYearlyIncome - projectedYearlyExpenses,
        today,
      }),
    [projectedYearlyIncome, projectedYearlyExpenses, today],
  );

  function exportIcs() {
    const year = new Date().getFullYear();
    const deadlines = getFiscalDeadlines(year);
    const ics = fiscalDeadlinesToIcs(deadlines, {
      calendarName: `Gainora — Plazos AEAT ${year}`,
    });
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gainora-plazos-${year}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <section
      className="mt-6 space-y-3 animate-fade-up"
      style={{ animationDelay: '280ms', animationFillMode: 'both' } as React.CSSProperties}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-[16px] font-semibold text-[var(--color-text)] tracking-tight">
          Calculadoras fiscales
        </h2>
        <button
          onClick={() => navigate('/lab')}
          className="text-[12.5px] text-[var(--color-text-tertiary)] hover:text-[var(--color-blue,#0A84FF)] inline-flex items-center gap-1"
        >
          Ver todas en Lab <ChevronRight className="w-3 h-3" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Modelo 100 IRPF */}
        <button
          onClick={() => navigate('/lab/modelo-100')}
          className="text-left p-4 rounded-[14px] bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[var(--color-blue,#0A84FF)] hover:shadow-[0_4px_14px_rgba(0,0,0,0.06)] transition-all"
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-[8px] bg-[rgba(10,132,255,0.10)] inline-flex items-center justify-center">
              <Calculator className="w-4 h-4 text-[var(--color-blue,#0A84FF)]" />
            </div>
            <div className="flex-1">
              <p className="text-[11.5px] uppercase tracking-wider font-semibold text-[var(--color-text-tertiary)]">
                Modelo 100 IRPF
              </p>
              <p className="text-[12.5px] text-[var(--color-text-secondary)]">
                Renta {new Date().getFullYear()}
              </p>
            </div>
          </div>
          <p className="text-[22px] font-bold tabular-nums text-[var(--color-text)] mt-2">
            {m100.outcome === 'TO_REFUND' ? '+' : m100.outcome === 'TO_PAY' ? '−' : ''}
            {fmtEur(Math.abs(m100.differential))}
          </p>
          <p
            className={`text-[12px] mt-1 font-medium ${m100.outcome === 'TO_REFUND' ? 'text-[var(--color-green,#30D158)]' : m100.outcome === 'TO_PAY' ? 'text-[var(--color-red,#FF453A)]' : 'text-[var(--color-text-tertiary)]'}`}
          >
            {m100.outcome === 'TO_REFUND'
              ? 'A devolver'
              : m100.outcome === 'TO_PAY'
                ? 'A pagar'
                : 'Sin diferencial'}{' '}
            · tipo medio {(m100.effectiveRate * 100).toFixed(1)}%
          </p>
        </button>

        {/* Optimizador IRPF */}
        <button
          onClick={() => navigate('/lab/optimizar-irpf')}
          className="text-left p-4 rounded-[14px] bg-gradient-to-br from-[rgba(175,82,222,0.05)] to-[rgba(10,132,255,0.05)] border border-[var(--color-border)] hover:border-[#AF52DE] hover:shadow-[0_4px_14px_rgba(0,0,0,0.06)] transition-all"
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-[8px] bg-[rgba(175,82,222,0.10)] inline-flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-[#AF52DE]" />
            </div>
            <div className="flex-1">
              <p className="text-[11.5px] uppercase tracking-wider font-semibold text-[var(--color-text-tertiary)]">
                Optimizar IRPF
              </p>
              <p className="text-[12.5px] text-[var(--color-text-secondary)]">
                Acciones fin de año
              </p>
            </div>
          </div>
          <p className="text-[22px] font-bold tabular-nums text-[var(--color-text)] mt-2">
            {fmtEur(irpfOpt.totalPotentialSaving)}
          </p>
          <p className="text-[12px] mt-1 text-[#AF52DE] font-medium">
            Ahorro potencial · {irpfOpt.suggestions.length} sugerencias
          </p>
        </button>

        {/* Modelo 130 forecast */}
        <button
          onClick={() => navigate('/lab/modelo-130-forecast')}
          className="text-left p-4 rounded-[14px] bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[var(--color-blue,#0A84FF)] hover:shadow-[0_4px_14px_rgba(0,0,0,0.06)] transition-all"
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-[8px] bg-[rgba(48,209,88,0.10)] inline-flex items-center justify-center">
              <LineChart className="w-4 h-4 text-[var(--color-green,#30D158)]" />
            </div>
            <div className="flex-1">
              <p className="text-[11.5px] uppercase tracking-wider font-semibold text-[var(--color-text-tertiary)]">
                Modelo 130
              </p>
              <p className="text-[12.5px] text-[var(--color-text-secondary)]">
                Pago fraccionado trimestral
              </p>
            </div>
          </div>
          <p className="text-[14px] font-semibold text-[var(--color-text)] mt-2">
            Forecast con datos reales
          </p>
          <p className="text-[12px] mt-1 text-[var(--color-text-tertiary)]">
            Proyección al cierre del trimestre con extrapolación lineal
          </p>
        </button>

        {/* Calendario .ics */}
        <button
          onClick={exportIcs}
          className="text-left p-4 rounded-[14px] bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[var(--color-orange,#FF9F0A)] hover:shadow-[0_4px_14px_rgba(0,0,0,0.06)] transition-all"
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-[8px] bg-[rgba(255,159,10,0.10)] inline-flex items-center justify-center">
              <Download className="w-4 h-4 text-[var(--color-orange,#FF9F0A)]" />
            </div>
            <div className="flex-1">
              <p className="text-[11.5px] uppercase tracking-wider font-semibold text-[var(--color-text-tertiary)]">
                Calendario AEAT
              </p>
              <p className="text-[12.5px] text-[var(--color-text-secondary)]">
                Descarga .ics {new Date().getFullYear()}
              </p>
            </div>
          </div>
          <p className="text-[14px] font-semibold text-[var(--color-text)] mt-2">
            Importar a Google / Apple Calendar
          </p>
          <p className="text-[12px] mt-1 text-[var(--color-orange,#FF9F0A)] font-medium">
            Click para descargar
          </p>
        </button>
      </div>
    </section>
  );
}
