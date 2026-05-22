// ============================================================================
// Model390Section.tsx — Resumen anual IVA (Modelo 390)
// ============================================================================
// Elena Vargas exigió este modelo: "sin el 390, en enero del año siguiente el
// usuario no puede cerrar el ejercicio". Backend en taxSummaryService:
// `buildAnnualSummary390`. El cálculo cuadra POR CONSTRUCCIÓN porque suma los
// mismos resultados que el 303 trimestre a trimestre.
//
// Esta sección expone al usuario:
//   - Cifra anual de IVA repercutido vs soportado.
//   - Resultado neto del año.
//   - Cuadre trimestral (Q1+Q2+Q3+Q4 ≈ neto anual).
//   - Si el cuadre no es 'ok' (delta >1€), aviso explícito — apunta a posible
//     bug interno o redondeo extremo, hay que llamar al gestor.
//   - Descarga PDF preformulario AEAT.
// ============================================================================

import { useEffect, useState } from 'react';
import { Calculator, Download, Info, ListChecks } from 'lucide-react';
import clsx from 'clsx';
import { api } from '@/lib/api';
import { fmtCurrency } from '@/lib/format';
import Card from '@/components/ui/Card';
import HelpTooltip from '@/components/ui/HelpTooltip';
import { useToast } from '@/components/ui/Toast';

interface AnnualVatSummaryByRate {
  rate: number;
  base: number;
  vat: number;
}
interface SurchargeByRate {
  rate: number;
  base: number;
  surcharge: number;
}
interface QuarterlyBreakdown {
  quarter: 1 | 2 | 3 | 4;
  vatRepercutido: number;
  vatSoportado: number;
  result: number;
}
interface Model390 {
  year: number;
  domesticByVatRate: AnnualVatSummaryByRate[];
  surchargeByRate: SurchargeByRate[];
  intraCommunity: { base: number; vat: number };
  exportNet: number;
  vatRepercutidoAnnual: number;
  vatSoportadoAnnual: number;
  netResult: number;
  quarterlyBreakdown: QuarterlyBreakdown[];
  reconciliation: 'ok' | 'mismatch';
  reconciliationDelta: number;
}

const CURRENT_YEAR = new Date().getFullYear();

interface Model390SectionProps {
  /** Si se controla desde TaxSummarySection con el mismo año seleccionado. */
  year?: number;
}

export default function Model390Section({ year: yearProp }: Model390SectionProps) {
  const { toast } = useToast();
  const [year, setYear] = useState(yearProp ?? CURRENT_YEAR);
  const [data, setData] = useState<Model390 | null>(null);
  const [loading, setLoading] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  // Si el padre cambia el año, lo seguimos. Si no lo controla, el usuario
  // navega aquí con sus propios botones.
  useEffect(() => {
    if (yearProp !== undefined && yearProp !== year) setYear(yearProp);
  }, [yearProp, year]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .get<{ success: boolean; data: Model390 }>(`/v1/dashboard/tax-summary/390?year=${year}`)
      .then((r) => {
        if (alive) setData(r.data);
      })
      .catch((e: Error) => toast('error', e.message))
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [year, toast]);

  async function downloadPdf() {
    try {
      const blob = await api.blob(`/v1/dashboard/tax-summary/390/pdf?year=${year}`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `modelo-390-${year}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      toast('error', e instanceof Error ? e.message : 'No se pudo descargar el PDF');
    }
  }

  return (
    <section
      className="mt-8 animate-fade-up"
      style={{ animationDelay: '160ms', animationFillMode: 'both' }}
      data-testid="model-390-section"
    >
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[9px] bg-[var(--color-blue-subtle)] text-[var(--color-blue)] flex items-center justify-center">
            <Calculator className="w-4 h-4" strokeWidth={1.9} />
          </div>
          <div>
            <h2 className="text-[18px] font-semibold text-[var(--color-text)] tracking-[-0.01em] flex items-center gap-1.5">
              Modelo 390 — Resumen anual IVA
              <HelpTooltip
                text="Declaración resumen anual del IVA. Cuadra con la suma de los 4 trimestres del 303 — si no, hay algo que revisar. Plazo de presentación: 30 de enero del año siguiente."
                maxWidth={320}
              />
            </h2>
            <p className="text-[12px] text-[var(--color-text-tertiary)]">
              Cierre anual {year}{' '}
              {data?.reconciliation === 'ok' ? (
                <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--color-green-subtle)] text-[var(--color-green)]">
                  Cuadra con los 303
                </span>
              ) : data?.reconciliation === 'mismatch' ? (
                <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--color-orange-subtle)] text-[var(--color-orange)]">
                  Desvío de {fmtCurrency(data.reconciliationDelta, 2)}
                </span>
              ) : null}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <YearPicker year={year} setYear={setYear} />
          <button
            type="button"
            onClick={downloadPdf}
            disabled={!data || loading}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-[12.5px] font-semibold bg-[var(--color-blue-subtle)] text-[var(--color-blue)] disabled:opacity-40 transition-colors"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={2.2} /> Descargar PDF
          </button>
        </div>
      </div>

      {loading || !data ? (
        <Card padding="lg">
          <div className="skeleton h-32 rounded-[12px]" />
        </Card>
      ) : (
        <Card padding="md">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <SummaryStat
              label="IVA repercutido anual"
              value={fmtCurrency(data.vatRepercutidoAnnual, 2)}
              tone="positive"
            />
            <SummaryStat
              label="IVA soportado anual"
              value={fmtCurrency(data.vatSoportadoAnnual, 2)}
              tone="negative"
            />
            <SummaryStat
              label={data.netResult >= 0 ? 'A ingresar (neto)' : 'A compensar (neto)'}
              value={fmtCurrency(Math.abs(data.netResult), 2)}
              tone={data.netResult >= 0 ? 'pay' : 'compensate'}
              bold
            />
          </div>

          <div className="border-t border-[var(--color-border)] mt-4 pt-3 flex items-center justify-between gap-3 flex-wrap">
            <p className="text-[11.5px] text-[var(--color-text-tertiary)] leading-relaxed max-w-[480px]">
              Esta cifra cuadra con la suma de los resultados presentados en los modelos 303 de los
              cuatro trimestres. Si Hacienda audita, ambas cifras tienen que coincidir.
            </p>
            <button
              type="button"
              onClick={() => setShowDetails((s) => !s)}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--color-blue)] hover:underline"
            >
              <ListChecks className="w-3.5 h-3.5" strokeWidth={2.2} />
              {showDetails ? 'Ocultar desglose' : 'Ver desglose completo'}
            </button>
          </div>

          {showDetails && <Model390Details data={data} />}
        </Card>
      )}
    </section>
  );
}

function YearPicker({ year, setYear }: { year: number; setYear: (y: number) => void }) {
  return (
    <div className="flex items-center gap-1 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[10px] p-1">
      <button
        type="button"
        onClick={() => setYear(year - 1)}
        aria-label="Año anterior"
        className="px-2 py-0.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-border)] rounded-[6px]"
      >
        −
      </button>
      <span className="text-[13px] font-semibold text-[var(--color-text)] min-w-[44px] text-center tabular-nums">
        {year}
      </span>
      <button
        type="button"
        onClick={() => setYear(year + 1)}
        disabled={year >= CURRENT_YEAR}
        aria-label="Año siguiente"
        className="px-2 py-0.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-border)] rounded-[6px] disabled:opacity-30 disabled:cursor-not-allowed"
      >
        +
      </button>
    </div>
  );
}

function SummaryStat({
  label,
  value,
  tone,
  bold,
}: {
  label: string;
  value: string;
  tone?: 'positive' | 'negative' | 'pay' | 'compensate';
  bold?: boolean;
}) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-[0.05em] font-semibold text-[var(--color-text-tertiary)] mb-1">
        {label}
      </p>
      <p
        className={clsx(
          'tabular-nums font-semibold',
          bold ? 'text-[22px]' : 'text-[18px]',
          tone === 'positive' && 'text-[var(--color-green)]',
          tone === 'negative' && 'text-[var(--color-orange)]',
          tone === 'pay' && 'text-[var(--color-orange)]',
          tone === 'compensate' && 'text-[var(--color-green)]',
          !tone && 'text-[var(--color-text)]',
        )}
      >
        {value}
      </p>
    </div>
  );
}

function Model390Details({ data }: { data: Model390 }) {
  return (
    <div className="mt-4 space-y-4">
      {/* Cuadre trimestral */}
      <div>
        <p className="text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[var(--color-text-tertiary)] mb-2">
          Cuadre trimestral
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {data.quarterlyBreakdown.map((q) => (
            <div
              key={q.quarter}
              className="px-3 py-2 rounded-[10px] bg-[var(--color-surface)] border border-[var(--color-border)]"
            >
              <p className="text-[11px] uppercase tracking-[0.05em] text-[var(--color-text-tertiary)] font-semibold">
                Q{q.quarter}
              </p>
              <p className="text-[14px] font-semibold tabular-nums text-[var(--color-text)] mt-0.5">
                {q.result >= 0 ? '+' : ''}
                {fmtCurrency(q.result, 2)}
              </p>
              <p className="text-[10.5px] text-[var(--color-text-tertiary)] tabular-nums mt-1 leading-tight">
                +{fmtCurrency(q.vatRepercutido, 2)} / −{fmtCurrency(q.vatSoportado, 2)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Bases anuales por tipo de IVA */}
      {data.domesticByVatRate.length > 0 && (
        <div>
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[var(--color-text-tertiary)] mb-2">
            Bases anuales por tipo de IVA
          </p>
          <div className="rounded-[10px] border border-[var(--color-border)] overflow-hidden">
            <table className="w-full text-[12.5px]">
              <thead className="bg-[var(--color-surface)]">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-[var(--color-text-tertiary)]">
                    Tipo IVA
                  </th>
                  <th className="px-3 py-2 text-right font-semibold text-[var(--color-text-tertiary)]">
                    Base
                  </th>
                  <th className="px-3 py-2 text-right font-semibold text-[var(--color-text-tertiary)]">
                    Cuota IVA
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.domesticByVatRate.map((row) => (
                  <tr key={row.rate} className="border-t border-[var(--color-border)]">
                    <td className="px-3 py-2 font-medium">{row.rate}%</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {fmtCurrency(row.base, 2)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{fmtCurrency(row.vat, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Operaciones especiales: intracomunitarias y exportación */}
      {(data.intraCommunity.base > 0 || data.exportNet > 0) && (
        <div>
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[var(--color-text-tertiary)] mb-2">
            Operaciones especiales (anuales)
          </p>
          <div className="space-y-1.5">
            {data.intraCommunity.base > 0 && (
              <div className="flex items-baseline justify-between text-[12.5px]">
                <span className="text-[var(--color-text-secondary)]">
                  Entregas intracomunitarias (casilla 59)
                </span>
                <span className="tabular-nums text-[var(--color-text)]">
                  {fmtCurrency(data.intraCommunity.base, 2)}
                </span>
              </div>
            )}
            {data.exportNet > 0 && (
              <div className="flex items-baseline justify-between text-[12.5px]">
                <span className="text-[var(--color-text-secondary)]">
                  Exportaciones a tercer país (casilla 60)
                </span>
                <span className="tabular-nums text-[var(--color-text)]">
                  {fmtCurrency(data.exportNet, 2)}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {data.reconciliation === 'mismatch' && (
        <div className="px-3 py-2 rounded-[10px] bg-[var(--color-orange-subtle)] border border-[var(--color-orange)] text-[12px] text-[var(--color-text)] flex items-start gap-2">
          <Info
            className="w-3.5 h-3.5 mt-0.5 text-[var(--color-orange)] shrink-0"
            strokeWidth={2.4}
          />
          <div>
            <strong className="font-semibold">Atención al cuadre.</strong> La suma de los resultados
            de los 4 trimestres se desvía {fmtCurrency(data.reconciliationDelta, 2)} del neto anual.
            Antes de presentar el 390, revisa con tu gestor si hubo ajustes manuales en algún Q.
          </div>
        </div>
      )}
    </div>
  );
}
