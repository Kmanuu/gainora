import { useState, useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { validateVatBook, type VatEntry } from '@/lib/insights/vatBookValidator';
import Pill from '@/components/ui/Pill';
import Banner from '@/components/ui/Banner';
import ProgressDonut from '@/components/ui/ProgressDonut';
import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';

const CLEAN: VatEntry[] = [
  {
    id: 'e1',
    date: '2026-01-15',
    base: 1000,
    vatRate: 21,
    vatAmount: 210,
    kind: 'REPERCUTIDO',
    partyNif: 'B11',
    invoiceNumber: '2026/001',
  },
  {
    id: 'e2',
    date: '2026-02-15',
    base: 500,
    vatRate: 21,
    vatAmount: 105,
    kind: 'SOPORTADO',
    partyNif: 'A22',
    invoiceNumber: 'F-001',
  },
  {
    id: 'e3',
    date: '2026-03-15',
    base: 1200,
    vatRate: 10,
    vatAmount: 120,
    kind: 'REPERCUTIDO',
    partyNif: 'B33',
    invoiceNumber: '2026/002',
  },
];
const DIRTY: VatEntry[] = [
  ...CLEAN,
  {
    id: 'e4',
    date: '2025-12-31',
    base: 100,
    vatRate: 21,
    vatAmount: 21,
    kind: 'REPERCUTIDO',
    partyNif: 'B44',
    invoiceNumber: '2025/099',
  }, // fuera rango
  {
    id: 'e5',
    date: '2026-04-15',
    base: 500,
    vatRate: 16,
    vatAmount: 80,
    kind: 'REPERCUTIDO',
    partyNif: 'B55',
    invoiceNumber: '2026/003',
  }, // tipo IVA inválido
  {
    id: 'e6',
    date: '2026-05-01',
    base: 200,
    vatRate: 21,
    vatAmount: 50,
    kind: 'REPERCUTIDO',
    partyNif: 'B66',
    invoiceNumber: '2026/004',
  }, // cuota mal
  {
    id: 'e7',
    date: '2026-05-15',
    base: 300,
    vatRate: 21,
    vatAmount: 63,
    kind: 'REPERCUTIDO',
    partyNif: 'B11',
    invoiceNumber: '2026/001',
  }, // dup factura B11 + 2026/001
];

export default function VatBookLabPage() {
  const [scenario, setScenario] = useState<'clean' | 'dirty'>('clean');
  const entries = scenario === 'clean' ? CLEAN : DIRTY;

  const result = useMemo(
    () =>
      validateVatBook({
        entries,
        range: { from: '2026-01-01', to: '2026-12-31' },
      }),
    [entries],
  );

  return (
    <LabPageShell
      title="Validador libro IVA"
      category="Validación"
      description="9 reglas (E001-E007 errores + W001/W002 warnings) verifican consistencia del libro IVA antes de presentar 303/390."
    >
      <div className="flex gap-2">
        <button
          onClick={() => setScenario('clean')}
          className={`px-3 h-9 rounded-[8px] border text-[13px] ${scenario === 'clean' ? 'border-[var(--color-blue)] bg-[var(--color-blue-subtle,rgba(10,132,255,0.10))]' : 'border-[var(--color-border)]'}`}
        >
          Libro limpio
        </button>
        <button
          onClick={() => setScenario('dirty')}
          className={`px-3 h-9 rounded-[8px] border text-[13px] ${scenario === 'dirty' ? 'border-[var(--color-red)] bg-[rgba(255,69,58,0.08)]' : 'border-[var(--color-border)]'}`}
        >
          Libro con errores
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-5 items-start">
        <div className="space-y-3">
          <Banner variant={result.ok ? 'success' : 'danger'}>{result.humanSummary}</Banner>
          {result.issues.length > 0 ? (
            <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
              <h3 className="text-[14px] font-semibold mb-3">Issues</h3>
              <ul className="space-y-2">
                {result.issues.map((iss, i) => {
                  const Icon =
                    iss.severity === 'error'
                      ? XCircle
                      : iss.severity === 'warning'
                        ? AlertTriangle
                        : CheckCircle2;
                  const color =
                    iss.severity === 'error'
                      ? 'text-[var(--color-red)]'
                      : 'text-[var(--color-orange)]';
                  return (
                    <li key={i} className="flex items-start gap-2 text-[13px]">
                      <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${color}`} />
                      <span className="font-mono text-[var(--color-text-tertiary)] mr-2">
                        {iss.code}
                      </span>
                      <span>{iss.message}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </div>
        <div className="flex flex-col items-center gap-2">
          <ProgressDonut
            value={result.score}
            max={100}
            showPercent
            size={140}
            centerSubLabel="Score"
          />
          <Pill tone={result.ok ? 'green' : 'red'}>
            {result.ok ? 'LIMPIO' : `${result.errorCount} ERR`}
          </Pill>
        </div>
      </div>

      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
        <h3 className="text-[14px] font-semibold mb-3">Asientos del libro ({entries.length})</h3>
        <table className="w-full text-[12.5px]">
          <thead>
            <tr className="text-left text-[var(--color-text-tertiary)] border-b border-[var(--color-border)]">
              <th className="py-2 pr-3">Fecha</th>
              <th className="py-2 pr-3">Tipo</th>
              <th className="py-2 pr-3">NIF</th>
              <th className="py-2 pr-3">Factura</th>
              <th className="py-2 pr-3 text-right">Base</th>
              <th className="py-2 pr-3 text-right">IVA %</th>
              <th className="py-2 text-right">Cuota</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id} className="border-b border-[var(--color-border)]">
                <td className="py-1.5 pr-3 font-mono">{e.date}</td>
                <td className="py-1.5 pr-3">
                  {e.kind === 'REPERCUTIDO' ? '📤' : '📥'} {e.kind}
                </td>
                <td className="py-1.5 pr-3 font-mono">{e.partyNif}</td>
                <td className="py-1.5 pr-3 font-mono">{e.invoiceNumber}</td>
                <td className="py-1.5 pr-3 text-right">{e.base.toFixed(2)}€</td>
                <td className="py-1.5 pr-3 text-right">{e.vatRate}%</td>
                <td className="py-1.5 text-right font-semibold">{e.vatAmount.toFixed(2)}€</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </LabPageShell>
  );
}
