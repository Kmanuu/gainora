import { useState, useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { convertQuoteToInvoice, type QuoteInput } from '@/lib/insights/quoteToInvoice';
import { Money } from '@/components/ui/Money';
import DescriptionList from '@/components/ui/DescriptionList';
import Banner from '@/components/ui/Banner';
import NumberInput from '@/components/ui/NumberInput';

const QUOTE_DEMO: QuoteInput = {
  id: 'q-001',
  quoteNumber: 'P-2026/005',
  createdAt: '2026-05-01',
  acceptedAt: '2026-05-15',
  clientId: 'c1',
  clientName: 'Acme S.L.',
  clientNif: 'B12345678',
  lines: [
    { description: 'Diseño identidad corporativa', quantity: 1, unitPrice: 1200, vatRate: 21 },
    {
      description: 'Sesión fotográfica',
      quantity: 1,
      unitPrice: 400,
      vatRate: 21,
      discountPercent: 10,
    },
    { description: 'Manual de marca PDF', quantity: 1, unitPrice: 300, vatRate: 21 },
  ],
  paymentTermsDays: 30,
  notes: 'Pago por transferencia. IBAN ES91 2100 0418 4502 0005 1332',
};

export default function QuoteToInvoiceLabPage() {
  const today = new Date().toISOString().slice(0, 10);
  const [prepayment, setPrepayment] = useState(0);

  const result = useMemo(
    () =>
      convertQuoteToInvoice({ ...QUOTE_DEMO, prepayment }, { today, series: today.slice(0, 4) }),
    [today, prepayment],
  );

  return (
    <LabPageShell
      title="Convertir presupuesto en factura"
      category="Insights"
      description="Una vez el cliente acepta el presupuesto, este servicio crea automáticamente la factura con todas las líneas, IVA, descuentos y aplica anticipos."
    >
      <div className="p-5 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-[14px]">
        <h3 className="text-[14px] font-semibold mb-2">Presupuesto original</h3>
        <p className="text-[13px] mb-2">
          <strong>{QUOTE_DEMO.quoteNumber}</strong> · {QUOTE_DEMO.clientName} (
          {QUOTE_DEMO.clientNif})
        </p>
        <p className="text-[12px] text-[var(--color-text-tertiary)]">
          Aceptado: {QUOTE_DEMO.acceptedAt}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-5">
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
          <h3 className="text-[14px] font-semibold mb-3">Líneas convertidas</h3>
          <table className="w-full text-[13px]">
            <thead>
              <tr className="text-left text-[var(--color-text-tertiary)] border-b border-[var(--color-border)]">
                <th className="py-2 pr-3">Concepto</th>
                <th className="py-2 pr-3 text-right">Cant.</th>
                <th className="py-2 pr-3 text-right">Precio</th>
                <th className="py-2 pr-3 text-right">IVA</th>
                <th className="py-2 text-right">Total línea</th>
              </tr>
            </thead>
            <tbody>
              {result.lines.map((l, i) => (
                <tr key={i} className="border-b border-[var(--color-border)]">
                  <td className="py-2 pr-3">
                    {l.description}
                    {l.discountPercent && (
                      <span className="ml-2 text-[11.5px] text-[var(--color-orange)]">
                        -{l.discountPercent}%
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-right">{l.quantity}</td>
                  <td className="py-2 pr-3 text-right">
                    <Money value={l.unitPrice} />
                  </td>
                  <td className="py-2 pr-3 text-right">{l.vatRate}%</td>
                  <td className="py-2 text-right font-semibold">
                    <Money value={l.lineTotal + l.lineVat} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Anticipo cobrado
            </label>
            <NumberInput
              value={prepayment}
              onChange={setPrepayment}
              min={0}
              step={100}
              decimals={2}
              suffix="€"
            />
          </div>
          <DescriptionList
            layout="inline"
            items={[
              { label: 'Base', value: <Money value={result.totalBase} /> },
              { label: 'IVA', value: <Money value={result.totalVat} /> },
              { label: 'Total bruto', value: <Money value={result.totalGross} /> },
              { label: 'Anticipo', value: <Money value={result.prepaymentApplied} /> },
              { label: 'A cobrar', value: <Money value={result.netAmountDue} /> },
            ]}
          />
        </div>
      </div>

      <Banner variant="info" title="Factura propuesta">
        Emisión {result.issueDate} · Vencimiento {result.dueDate} · Derivada de quote{' '}
        <code>{result.derivedFromQuoteId}</code>
      </Banner>
    </LabPageShell>
  );
}
