// ============================================================================
// Model347Section.tsx — Modelo 347 anual de operaciones >3.005,06€
// ============================================================================
// Elena Vargas P0: "todos los años a finales de febrero. Multas si no lo
// presentas." Cubre operaciones agregadas con un MISMO tercero durante el
// año natural que superan el umbral oficial de 3.005,06€ (Art. 32.2 RGAT).
// Backend en taxSummaryService: `buildModel347`. Endpoint /v1/dashboard/
// tax-summary/347?year=YYYY (PR #55).
// ============================================================================

import { useEffect, useState } from 'react';
import { Calendar, Info } from 'lucide-react';
import { api } from '@/lib/api';
import { fmtCurrency } from '@/lib/format';
import Card from '@/components/ui/Card';
import HelpTooltip from '@/components/ui/HelpTooltip';
import { useToast } from '@/components/ui/Toast';

const THRESHOLD_EUR = 3005.06;

interface Model347Operation {
  taxId: string;
  name: string;
  role: 'CLIENT' | 'SUPPLIER';
  totalAmount: number;
  byQuarter: { q1: number; q2: number; q3: number; q4: number };
  hasSurcharge: boolean;
}

interface Model347 {
  year: number;
  operations: Model347Operation[];
  totalOperations: number;
  totalAmount: number;
}

interface Model347SectionProps {
  year: number;
}

export default function Model347Section({ year }: Model347SectionProps) {
  const { toast } = useToast();
  const [data, setData] = useState<Model347 | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .get<{ success: boolean; data: Model347 }>(`/v1/dashboard/tax-summary/347?year=${year}`)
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

  return (
    <section
      className="mt-8 animate-fade-up"
      style={{ animationDelay: '240ms', animationFillMode: 'both' }}
      data-testid="model-347-section"
    >
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[9px] bg-[var(--color-purple-subtle)] text-[var(--color-purple)] flex items-center justify-center">
            <Calendar className="w-4 h-4" strokeWidth={1.9} />
          </div>
          <div>
            <h2 className="text-[18px] font-semibold text-[var(--color-text)] tracking-[-0.01em] flex items-center gap-1.5">
              Modelo 347 — Operaciones con terceros &gt; {fmtCurrency(THRESHOLD_EUR, 2)}
              <HelpTooltip
                text="Declaración anual de operaciones con cualquier persona o entidad cuyo importe total supere los 3.005,06€ en el año natural. Plazo: 28-29 febrero del año siguiente."
                maxWidth={340}
              />
            </h2>
            <p className="text-[12px] text-[var(--color-text-tertiary)]">
              Ejercicio {year}
              {data && data.totalOperations > 0 && (
                <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--color-purple-subtle)] text-[var(--color-purple)]">
                  {data.totalOperations} cliente{data.totalOperations !== 1 ? 's' : ''} ·{' '}
                  {fmtCurrency(data.totalAmount, 2)}
                </span>
              )}
            </p>
          </div>
        </div>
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
                Sin operaciones que superen el umbral este año
              </p>
              <p className="text-[12.5px] text-[var(--color-text-secondary)] mt-1 leading-relaxed max-w-[640px]">
                Sólo se declaran los terceros con los que has tenido operaciones por más de{' '}
                {fmtCurrency(THRESHOLD_EUR, 2)} en total durante el año natural. Si todavía no has
                llegado a ese importe con ningún cliente, no tienes obligación de presentar el 347
                este ejercicio.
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
                    NIF
                  </th>
                  <th className="px-3 py-2 text-right font-semibold text-[var(--color-text-tertiary)] text-[11.5px] uppercase tracking-[0.05em]">
                    Q1
                  </th>
                  <th className="px-3 py-2 text-right font-semibold text-[var(--color-text-tertiary)] text-[11.5px] uppercase tracking-[0.05em]">
                    Q2
                  </th>
                  <th className="px-3 py-2 text-right font-semibold text-[var(--color-text-tertiary)] text-[11.5px] uppercase tracking-[0.05em]">
                    Q3
                  </th>
                  <th className="px-3 py-2 text-right font-semibold text-[var(--color-text-tertiary)] text-[11.5px] uppercase tracking-[0.05em]">
                    Q4
                  </th>
                  <th className="px-3 py-2 text-right font-semibold text-[var(--color-text-tertiary)] text-[11.5px] uppercase tracking-[0.05em]">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.operations.map((op) => (
                  <tr key={op.taxId} className="border-t border-[var(--color-border)]">
                    <td className="px-3 py-2.5 font-medium text-[var(--color-text)]">
                      {op.name}
                      {op.hasSurcharge && (
                        <span className="ml-1.5 text-[10.5px] uppercase tracking-[0.04em] px-1.5 py-0.5 rounded-[4px] bg-[var(--color-orange-subtle)] text-[var(--color-orange)] font-semibold">
                          REC
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[12px] text-[var(--color-text-secondary)] tabular-nums">
                      {op.taxId}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[var(--color-text-secondary)]">
                      {op.byQuarter.q1 > 0 ? fmtCurrency(op.byQuarter.q1, 2) : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[var(--color-text-secondary)]">
                      {op.byQuarter.q2 > 0 ? fmtCurrency(op.byQuarter.q2, 2) : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[var(--color-text-secondary)]">
                      {op.byQuarter.q3 > 0 ? fmtCurrency(op.byQuarter.q3, 2) : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[var(--color-text-secondary)]">
                      {op.byQuarter.q4 > 0 ? fmtCurrency(op.byQuarter.q4, 2) : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-[var(--color-text)]">
                      {fmtCurrency(op.totalAmount, 2)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[var(--color-surface)]">
                <tr>
                  <td
                    colSpan={6}
                    className="px-3 py-2.5 text-right font-semibold text-[12px] uppercase tracking-[0.05em] text-[var(--color-text-tertiary)]"
                  >
                    Total declarable
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-bold text-[14px] text-[var(--color-text)]">
                    {fmtCurrency(data.totalAmount, 2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <p className="text-[11.5px] text-[var(--color-text-tertiary)] mt-3 leading-relaxed">
            Documento informativo. No sustituye la presentación oficial en sede AEAT. Verifica antes
            de presentar — especialmente que los NIFs estén bien escritos y que ningún cliente quede
            excluido por error (los que se queden en ≤ 3.005,06€ NO entran).
            <strong> REC</strong> = cliente con recargo de equivalencia (casilla A del formulario).
          </p>
        </Card>
      )}
    </section>
  );
}
