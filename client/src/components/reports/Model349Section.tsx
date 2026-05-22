// ============================================================================
// Model349Section.tsx — Operaciones intracomunitarias del trimestre (Modelo 349)
// ============================================================================
// Elena Vargas: "si el cliente tiene facturas a empresas UE, sin el 349 NO
// puede declarar trimestralmente y se expone a multas". Diego: "los autónomos
// digitales con clientes europeos NO compran una app que no lo cubra".
// Backend en taxSummaryService: `buildModel349`. Lista las operaciones EU_INTRA
// del periodo agrupadas por cliente + tipo de operación (E/A/T).
// ============================================================================

import { useEffect, useState } from 'react';
import { Globe2, Download, Info } from 'lucide-react';
import { api } from '@/lib/api';
import { fmtCurrency } from '@/lib/format';
import Card from '@/components/ui/Card';
import HelpTooltip from '@/components/ui/HelpTooltip';
import { useToast } from '@/components/ui/Toast';

interface Model349Operation {
  clientTaxId: string;
  clientName: string;
  operationType: 'E' | 'A' | 'T';
  base: number;
}
interface Model349 {
  year: number;
  quarter: 1 | 2 | 3 | 4;
  from: string;
  to: string;
  operations: Model349Operation[];
  totalBase: number;
  totalOperations: number;
}

const OPERATION_LABEL: Record<'E' | 'A' | 'T', string> = {
  E: 'Entrega',
  A: 'Adquisición',
  T: 'Triangular',
};

interface Model349SectionProps {
  year: number;
  quarter: 1 | 2 | 3 | 4;
}

export default function Model349Section({ year, quarter }: Model349SectionProps) {
  const { toast } = useToast();
  const [data, setData] = useState<Model349 | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .get<{ success: boolean; data: Model349 }>(
        `/v1/dashboard/tax-summary/349?year=${year}&quarter=${quarter}`,
      )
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
  }, [year, quarter, toast]);

  async function downloadPdf() {
    try {
      const blob = await api.blob(
        `/v1/dashboard/tax-summary/349/pdf?year=${year}&quarter=${quarter}`,
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `modelo-349-Q${quarter}-${year}.pdf`;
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
      style={{ animationDelay: '200ms', animationFillMode: 'both' }}
      data-testid="model-349-section"
    >
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[9px] bg-[var(--color-green-subtle)] text-[var(--color-green)] flex items-center justify-center">
            <Globe2 className="w-4 h-4" strokeWidth={1.9} />
          </div>
          <div>
            <h2 className="text-[18px] font-semibold text-[var(--color-text)] tracking-[-0.01em] flex items-center gap-1.5">
              Modelo 349 — Operaciones intracomunitarias
              <HelpTooltip
                text="Declaración recapitulativa trimestral de operaciones con clientes UE registrados en el VIES. Plazo de presentación: 20 del mes siguiente al cierre del Q (o mensual si superas 50.000€)."
                maxWidth={320}
              />
            </h2>
            <p className="text-[12px] text-[var(--color-text-tertiary)]">
              Q{quarter} {year}
              {data && data.totalOperations > 0 && (
                <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--color-green-subtle)] text-[var(--color-green)]">
                  {data.totalOperations} operaciones · {fmtCurrency(data.totalBase, 2)}
                </span>
              )}
            </p>
          </div>
        </div>

        {data && data.totalOperations > 0 && (
          <button
            type="button"
            onClick={downloadPdf}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-[12.5px] font-semibold bg-[var(--color-green-subtle)] text-[var(--color-green)] disabled:opacity-40 transition-colors"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={2.2} /> Descargar PDF
          </button>
        )}
      </div>

      {loading || !data ? (
        <Card padding="lg">
          <div className="skeleton h-24 rounded-[12px]" />
        </Card>
      ) : data.totalOperations === 0 ? (
        <Card padding="md">
          <div className="flex items-start gap-2.5">
            <Info
              className="w-4 h-4 mt-0.5 text-[var(--color-text-tertiary)] shrink-0"
              strokeWidth={2}
            />
            <div>
              <p className="text-[13.5px] font-semibold text-[var(--color-text)]">
                Sin operaciones intracomunitarias este trimestre
              </p>
              <p className="text-[12.5px] text-[var(--color-text-secondary)] mt-1 leading-relaxed max-w-[640px]">
                Cuando emitas facturas a clientes europeos cuyo régimen sea "Intracomunitaria" y su
                NIF-IVA esté validado en VIES, aparecerán aquí listas para presentar al 349. Puedes
                comprobar un NIF desde Herramientas → Validar NIF.
              </p>
            </div>
          </div>
        </Card>
      ) : (
        <Card padding="md">
          <div className="rounded-[10px] border border-[var(--color-border)] overflow-hidden">
            <table className="w-full text-[13px]">
              <thead className="bg-[var(--color-surface)]">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-[var(--color-text-tertiary)] text-[11.5px] uppercase tracking-[0.05em]">
                    Cliente
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-[var(--color-text-tertiary)] text-[11.5px] uppercase tracking-[0.05em]">
                    NIF-IVA
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-[var(--color-text-tertiary)] text-[11.5px] uppercase tracking-[0.05em]">
                    Operación
                  </th>
                  <th className="px-3 py-2 text-right font-semibold text-[var(--color-text-tertiary)] text-[11.5px] uppercase tracking-[0.05em]">
                    Base
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.operations.map((op) => (
                  <tr
                    key={`${op.clientTaxId}-${op.operationType}`}
                    className="border-t border-[var(--color-border)]"
                  >
                    <td className="px-3 py-2.5 font-medium text-[var(--color-text)]">
                      {op.clientName}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[12px] text-[var(--color-text-secondary)] tabular-nums">
                      {op.clientTaxId}
                    </td>
                    <td className="px-3 py-2.5 text-[var(--color-text-secondary)]">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-[6px] text-[11px] font-semibold bg-[var(--color-blue-subtle)] text-[var(--color-blue)]">
                        {op.operationType}
                      </span>{' '}
                      {OPERATION_LABEL[op.operationType]}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-[var(--color-text)]">
                      {fmtCurrency(op.base, 2)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[var(--color-surface)]">
                <tr>
                  <td
                    colSpan={3}
                    className="px-3 py-2.5 text-right font-semibold text-[12px] uppercase tracking-[0.05em] text-[var(--color-text-tertiary)]"
                  >
                    Total
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-bold text-[14px] text-[var(--color-text)]">
                    {fmtCurrency(data.totalBase, 2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <p className="text-[11.5px] text-[var(--color-text-tertiary)] mt-3 leading-relaxed">
            Documento informativo. No sustituye la presentación oficial en sede AEAT. Verifica los
            datos antes de presentar — especialmente los NIF-IVA, que deben estar activos en VIES en
            el momento de la presentación.
          </p>
        </Card>
      )}
    </section>
  );
}
