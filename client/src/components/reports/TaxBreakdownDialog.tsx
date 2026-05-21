// ============================================================================
// TaxBreakdownDialog.tsx — Trazabilidad factura a factura del 303/130
// ============================================================================
// Criterio #5 del sello de fiabilidad 99.99% (ver feedback_proceso_trabajo).
// Adriana (autónoma escéptica) lo exigió: "necesito saber de dónde sale este 487€".
//
// Se abre desde TaxSummarySection cuando el usuario pulsa "Ver desglose".
// Consume GET /v1/dashboard/tax-summary/breakdown y muestra dos tablas:
//   1) Facturas que componen IVA repercutido / IRPF retenido.
//   2) Gastos (FixedCost + VariableCost) que componen IVA soportado.
// ============================================================================

import { useEffect, useState } from 'react';
import { ArrowLeftRight, FileText, Info, Receipt } from 'lucide-react';
import clsx from 'clsx';
import { api } from '@/lib/api';
import { fmtCurrency } from '@/lib/format';
import Modal from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';

interface InvoiceBreakdownItem {
  id: string;
  number: string | null;
  series: string;
  issueDate: string;
  appliedAt: string;
  clientName: string;
  taxRegime: 'NATIONAL' | 'EU_INTRA' | 'NON_EU';
  isRectification: boolean;
  rectificationReason: string | null;
  rectifies: { number: string | null; series: string } | null;
  subtotalNet: number;
  totalVat: number;
  totalIrpf: number;
  totalGross: number;
  status: string;
}

interface CostBreakdownItem {
  id: string;
  name: string;
  netInPeriod: number;
  vatInPeriod: number;
  vatRate: number;
  isInvestment: boolean;
  origin: 'FIXED' | 'VARIABLE';
}

interface BreakdownData {
  period: { year: number; quarter: number; from: string; to: string; label: string };
  invoices: InvoiceBreakdownItem[];
  costs: CostBreakdownItem[];
  totals: {
    invoicesNet: number;
    invoicesVat: number;
    invoicesIrpf: number;
    costsNet: number;
    costsVat: number;
  };
}

interface Props {
  open: boolean;
  onClose: () => void;
  year: number;
  quarter: 1 | 2 | 3 | 4;
}

// Etiquetas en castellano para los enum de RectificationReason — coherentes
// con el microcopy votado en el debate de las 5 visiones (Opción D).
const REASON_LABEL: Record<string, string> = {
  MATERIAL_ERROR: 'Error material (aplicada al Q de la original)',
  POST_DISCOUNT: 'Descuento posterior',
  POST_PRICE_CHANGE: 'Cambio de precio posterior',
  RETURN: 'Devolución del cliente',
  INSOLVENCY: 'Insolvencia / concurso del deudor',
};

const REGIME_LABEL: Record<string, string> = {
  NATIONAL: 'Nacional',
  EU_INTRA: 'UE intracomunitaria',
  NON_EU: 'Exportación',
};

export default function TaxBreakdownDialog({ open, onClose, year, quarter }: Props) {
  const { toast } = useToast();
  const [data, setData] = useState<BreakdownData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    api
      .get<{ success: boolean; data: BreakdownData }>(
        `/v1/dashboard/tax-summary/breakdown?year=${year}&quarter=${quarter}`,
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
  }, [open, year, quarter, toast]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Desglose Q${quarter} ${year}`}
      subtitle="Cada factura y gasto que se ha sumado en este trimestre"
      width="lg"
    >
      {loading && (
        <div className="text-[13px] text-[var(--color-text-secondary)] py-6 text-center">
          Cargando…
        </div>
      )}

      {!loading && data && (
        <div className="space-y-6">
          {/* Facturas */}
          <section>
            <header className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <Receipt className="w-4 h-4 text-[var(--color-purple)]" strokeWidth={2.2} />
                <h3 className="text-[13.5px] font-semibold text-[var(--color-text)]">
                  Facturas del trimestre
                </h3>
              </div>
              <span className="text-[11px] text-[var(--color-text-tertiary)] tabular-nums">
                {data.invoices.length} facturas · IVA {fmtCurrency(data.totals.invoicesVat, 2)}
              </span>
            </header>

            {data.invoices.length === 0 && (
              <p className="text-[12.5px] text-[var(--color-text-secondary)] italic py-3">
                Sin facturas emitidas en este periodo.
              </p>
            )}

            {data.invoices.length > 0 && (
              <div className="border border-[var(--color-border)] rounded-[10px] overflow-hidden">
                <table className="w-full text-[12px]">
                  <thead className="bg-[var(--color-surface)] text-[10.5px] uppercase tracking-[0.06em] text-[var(--color-text-tertiary)]">
                    <tr>
                      <th className="text-left px-3 py-2 font-semibold">Factura</th>
                      <th className="text-left px-3 py-2 font-semibold">Cliente</th>
                      <th className="text-right px-3 py-2 font-semibold">Base</th>
                      <th className="text-right px-3 py-2 font-semibold">IVA</th>
                      <th className="text-right px-3 py-2 font-semibold">IRPF</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.invoices.map((inv) => (
                      <tr
                        key={inv.id}
                        className="border-t border-[var(--color-border)] hover:bg-[var(--color-surface)]"
                      >
                        <td className="px-3 py-2">
                          <div className="font-medium text-[var(--color-text)]">
                            {inv.number ?? '—'}
                          </div>
                          <div className="text-[10.5px] text-[var(--color-text-secondary)]">
                            {new Date(inv.appliedAt).toLocaleDateString('es-ES')}
                            {inv.appliedAt !== inv.issueDate && (
                              <span className="ml-1 inline-flex items-center gap-0.5 text-[var(--color-orange)]">
                                <ArrowLeftRight className="w-3 h-3" strokeWidth={2.2} />
                                Aplicada Q de la original
                              </span>
                            )}
                            {inv.taxRegime !== 'NATIONAL' && (
                              <span className="ml-1.5 text-[var(--color-blue)]">
                                · {REGIME_LABEL[inv.taxRegime]}
                              </span>
                            )}
                          </div>
                          {inv.isRectification && (
                            <div className="text-[10.5px] text-[var(--color-orange)] mt-0.5">
                              Rectifica {inv.rectifies?.number}
                              {inv.rectificationReason && (
                                <span className="text-[var(--color-text-tertiary)]">
                                  {' · '}
                                  {REASON_LABEL[inv.rectificationReason] ?? inv.rectificationReason}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-[var(--color-text)]">{inv.clientName}</td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {fmtCurrency(inv.subtotalNet, 2)}
                        </td>
                        <td
                          className={clsx(
                            'px-3 py-2 text-right tabular-nums',
                            inv.totalVat < 0 && 'text-[var(--color-orange)]',
                          )}
                        >
                          {fmtCurrency(inv.totalVat, 2)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-[var(--color-text-secondary)]">
                          {inv.totalIrpf > 0 ? fmtCurrency(inv.totalIrpf, 2) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-[var(--color-surface)]">
                    <tr>
                      <td
                        colSpan={2}
                        className="px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--color-text-tertiary)]"
                      >
                        Total
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {fmtCurrency(data.totals.invoicesNet, 2)}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {fmtCurrency(data.totals.invoicesVat, 2)}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {fmtCurrency(data.totals.invoicesIrpf, 2)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>

          {/* Gastos */}
          <section>
            <header className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[var(--color-blue)]" strokeWidth={2.2} />
                <h3 className="text-[13.5px] font-semibold text-[var(--color-text)]">
                  Gastos deducibles del trimestre
                </h3>
              </div>
              <span className="text-[11px] text-[var(--color-text-tertiary)] tabular-nums">
                {data.costs.length} gastos · IVA {fmtCurrency(data.totals.costsVat, 2)}
              </span>
            </header>

            {data.costs.length === 0 && (
              <p className="text-[12.5px] text-[var(--color-text-secondary)] italic py-3">
                Sin gastos deducibles en este periodo.
              </p>
            )}

            {data.costs.length > 0 && (
              <div className="border border-[var(--color-border)] rounded-[10px] overflow-hidden">
                <table className="w-full text-[12px]">
                  <thead className="bg-[var(--color-surface)] text-[10.5px] uppercase tracking-[0.06em] text-[var(--color-text-tertiary)]">
                    <tr>
                      <th className="text-left px-3 py-2 font-semibold">Gasto</th>
                      <th className="text-left px-3 py-2 font-semibold">Tipo</th>
                      <th className="text-right px-3 py-2 font-semibold">Base</th>
                      <th className="text-right px-3 py-2 font-semibold">IVA ({''})</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.costs.map((c) => (
                      <tr
                        key={`${c.origin}-${c.id}`}
                        className="border-t border-[var(--color-border)] hover:bg-[var(--color-surface)]"
                      >
                        <td className="px-3 py-2">
                          <div className="font-medium text-[var(--color-text)]">{c.name}</div>
                          <div className="text-[10.5px] text-[var(--color-text-secondary)]">
                            {c.origin === 'FIXED' ? 'Gasto fijo' : 'Gasto variable'}
                            {c.isInvestment && (
                              <span className="ml-1.5 text-[var(--color-purple)]">
                                · Bien de inversión
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-[var(--color-text-secondary)] text-[11.5px]">
                          IVA {c.vatRate}%
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {fmtCurrency(c.netInPeriod, 2)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {fmtCurrency(c.vatInPeriod, 2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-[var(--color-surface)]">
                    <tr>
                      <td
                        colSpan={2}
                        className="px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--color-text-tertiary)]"
                      >
                        Total
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {fmtCurrency(data.totals.costsNet, 2)}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {fmtCurrency(data.totals.costsVat, 2)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>

          {/* Aviso sobre rectificativas MATERIAL_ERROR */}
          {data.invoices.some((inv) => inv.rectificationReason === 'MATERIAL_ERROR') && (
            <div className="flex items-start gap-2 p-3 rounded-[10px] bg-[var(--color-orange-subtle)] border border-[rgba(255,149,0,0.25)]">
              <Info
                className="w-4 h-4 text-[var(--color-orange)] mt-0.5 shrink-0"
                strokeWidth={2.2}
              />
              <p className="text-[12px] text-[var(--color-text)]">
                Hay rectificativas por error material en este trimestre. Si afectan a un 303 que ya
                presentaste, debes presentar una <strong>declaración complementaria</strong> en sede
                AEAT (RD 1619/2012 Art. 15.1).
              </p>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
