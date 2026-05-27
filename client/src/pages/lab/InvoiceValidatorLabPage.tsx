import { useState, useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { validateInvoice, type InvoiceInput } from '@/lib/insights/invoiceComplianceValidator';
import { Money } from '@/components/ui/Money';
import Banner from '@/components/ui/Banner';
import ProgressDonut from '@/components/ui/ProgressDonut';
import Pill from '@/components/ui/Pill';
import { CheckCircle2, XCircle } from 'lucide-react';

const DEMO: InvoiceInput = {
  invoiceNumber: '2026/001',
  issueDate: '2026-03-15',
  issuerNif: '00000000T',
  issuerName: 'Manuel Laguna',
  issuerAddress: 'Calle Mayor 1, Madrid',
  customerNif: 'B12345678',
  customerName: 'Acme S.L.',
  lineItems: [{ description: 'Consultoría', quantity: 10, unitPrice: 100, vatRate: 21 }],
  reportedBase: 1000,
  reportedVat: 210,
  reportedTotal: 1210,
  operationType: 'NATIONAL',
};

const BROKEN: InvoiceInput = {
  ...DEMO,
  invoiceNumber: '',
  issuerNif: 'inválido',
  customerNif: '',
  reportedTotal: 1500,
  lineItems: [{ description: '', quantity: 0, unitPrice: -10, vatRate: 16 }],
};

export default function InvoiceValidatorLabPage() {
  const [invoice, setInvoice] = useState<InvoiceInput>(DEMO);
  const result = useMemo(() => validateInvoice(invoice, { today: '2026-05-25' }), [invoice]);

  return (
    <LabPageShell
      title="Validador conformidad factura"
      category="Validación"
      description="15 reglas (I001-I015) según RD 1619/2012 y normativa Verifactu (RD 1007/2023)."
    >
      <div className="flex gap-2">
        <button
          onClick={() => setInvoice(DEMO)}
          className="px-3 h-9 rounded-[8px] border border-[var(--color-border)] text-[13px] hover:bg-[var(--color-surface-alt)]"
        >
          Factura correcta
        </button>
        <button
          onClick={() => setInvoice(BROKEN)}
          className="px-3 h-9 rounded-[8px] border border-[var(--color-border)] text-[13px] hover:bg-[var(--color-surface-alt)]"
        >
          Factura rota
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-5 items-start">
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] space-y-3">
          <h3 className="text-[14px] font-semibold mb-2">Factura a validar</h3>
          <pre className="text-[12px] font-mono bg-[var(--color-surface-alt)] p-3 rounded-[8px] overflow-x-auto">
            {JSON.stringify(invoice, null, 2)}
          </pre>
        </div>
        <div className="flex flex-col items-center gap-2">
          <ProgressDonut
            value={result.score}
            max={100}
            showPercent
            size={140}
            centerSubLabel="Score"
          />
          <Pill tone={result.ok ? 'green' : 'red'}>{result.ok ? 'VÁLIDA' : 'NO VÁLIDA'}</Pill>
          <div className="text-[12px] text-[var(--color-text-tertiary)] text-center">
            {result.errorCount} error · {result.warningCount} aviso
          </div>
        </div>
      </div>

      {result.issues.length === 0 ? (
        <Banner variant="success" title="Sin errores">
          La factura cumple los 15 requisitos legales.
        </Banner>
      ) : (
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
          <h3 className="text-[14px] font-semibold mb-3">Issues detectados</h3>
          <ul className="space-y-2">
            {result.issues.map((iss, i) => (
              <li key={i} className="flex items-start gap-2 text-[13px]">
                {iss.severity === 'error' ? (
                  <XCircle className="w-4 h-4 text-[var(--color-red)] mt-0.5 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[var(--color-orange)] mt-0.5 shrink-0" />
                )}
                <span className="font-mono text-[var(--color-text-tertiary)] mr-2">{iss.code}</span>
                <span>
                  {iss.message}{' '}
                  <span className="text-[var(--color-text-tertiary)]">({iss.field})</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Banner variant="info">
        <Money value={invoice.reportedBase + invoice.reportedVat} /> total declarado · operación{' '}
        {invoice.operationType ?? 'NATIONAL'}.
      </Banner>
    </LabPageShell>
  );
}
