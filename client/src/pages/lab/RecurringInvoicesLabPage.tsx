import { useState, useMemo } from 'react';
import LabPageShell from './LabPageShell';
import {
  generateRecurringInvoices,
  type RecurringContract,
} from '@/lib/insights/recurringInvoiceGenerator';
import { Money } from '@/components/ui/Money';
import Pill from '@/components/ui/Pill';
import { Avatar } from '@/components/ui/Avatar';

const DEMO_CONTRACTS: RecurringContract[] = [
  {
    id: 'c1',
    clientId: 'cli1',
    clientName: 'Acme S.L.',
    amountPerPeriod: 1500,
    vatRate: 21,
    frequency: 'MONTHLY',
    startsAt: '2026-01-01',
    description: 'Mantenimiento mensual',
  },
  {
    id: 'c2',
    clientId: 'cli2',
    clientName: 'Tech Innovate SL',
    amountPerPeriod: 4500,
    vatRate: 21,
    irpfPercent: 15,
    frequency: 'QUARTERLY',
    startsAt: '2026-02-15',
    description: 'Asesoría tecnológica',
  },
  {
    id: 'c3',
    clientId: 'cli3',
    clientName: 'StartUp XYZ',
    amountPerPeriod: 12000,
    vatRate: 21,
    frequency: 'ANNUAL',
    startsAt: '2026-03-01',
    description: 'Licencia anual',
  },
];

export default function RecurringInvoicesLabPage() {
  const [from] = useState('2026-01-01');
  const [to] = useState('2026-12-31');

  const drafts = useMemo(() => generateRecurringInvoices(DEMO_CONTRACTS, { from, to }), [from, to]);

  const proratedCount = drafts.filter((d) => d.isProrated).length;

  return (
    <LabPageShell
      title="Facturas recurrentes — Generador"
      category="Insights"
      description="Dados 3 contratos demo activos, genera todas las facturas a emitir durante 2026, con prorrateo del primer periodo cuando el contrato empieza a mitad."
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[12px]">
          <p className="text-[11px] text-[var(--color-text-tertiary)] uppercase tracking-wider">
            Facturas a emitir
          </p>
          <p className="text-[22px] font-bold mt-1">{drafts.length}</p>
        </div>
        <div className="p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[12px]">
          <p className="text-[11px] text-[var(--color-text-tertiary)] uppercase tracking-wider">
            Total año (con IVA)
          </p>
          <p className="text-[22px] font-bold mt-1">
            <Money value={drafts.reduce((a, d) => a + d.total, 0)} />
          </p>
        </div>
        <div className="p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[12px]">
          <p className="text-[11px] text-[var(--color-text-tertiary)] uppercase tracking-wider">
            Prorrateadas
          </p>
          <p className="text-[22px] font-bold mt-1">{proratedCount}</p>
        </div>
      </div>

      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
        <h3 className="text-[14px] font-semibold mb-3">Borradores generados</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="text-left text-[var(--color-text-tertiary)] border-b border-[var(--color-border)]">
                <th className="py-2 pr-3">Fecha</th>
                <th className="py-2 pr-3">Cliente</th>
                <th className="py-2 pr-3">Periodo</th>
                <th className="py-2 pr-3 text-right">Base</th>
                <th className="py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {drafts.map((d) => (
                <tr key={d.occurrenceKey} className="border-b border-[var(--color-border)]">
                  <td className="py-2 pr-3 font-mono">{d.issueDate}</td>
                  <td className="py-2 pr-3">
                    <div className="inline-flex items-center gap-2">
                      <Avatar name={d.clientName} size={24} />
                      <span>{d.clientName}</span>
                      {d.isProrated && (
                        <Pill tone="orange" size="sm">
                          prorrateada
                        </Pill>
                      )}
                    </div>
                  </td>
                  <td className="py-2 pr-3 text-[var(--color-text-secondary)] font-mono text-[12px]">
                    {d.periodStart} → {d.periodEnd}
                  </td>
                  <td className="py-2 pr-3 text-right">
                    <Money value={d.base} />
                  </td>
                  <td className="py-2 text-right font-semibold">
                    <Money value={d.total} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </LabPageShell>
  );
}
