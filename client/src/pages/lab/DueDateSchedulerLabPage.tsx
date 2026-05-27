import { useState, useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { recommendIssueDate } from '@/lib/insights/dueDateScheduler';
import NumberInput from '@/components/ui/NumberInput';
import { Money } from '@/components/ui/Money';
import KpiTrend from '@/components/ui/KpiTrend';
import Pill from '@/components/ui/Pill';
import { CheckCircle2, XCircle } from 'lucide-react';

export default function DueDateSchedulerLabPage() {
  const today = new Date().toISOString().slice(0, 10);
  const [amount, setAmount] = useState(2500);
  const [paymentTerms, setPaymentTerms] = useState(30);
  const [balance, setBalance] = useState(3500);
  const [minBalance, setMinBalance] = useState(2000);

  const r = useMemo(
    () =>
      recommendIssueDate({
        today,
        paymentTermsDays: paymentTerms,
        currentBalance: balance,
        minimumBalance: minBalance,
        invoiceAmount: amount,
        windowDays: 14,
      }),
    [today, paymentTerms, balance, minBalance, amount],
  );

  return (
    <LabPageShell
      title="Scheduler de emisión óptima"
      category="Insights"
      description="Sugiere el mejor día para emitir tu próxima factura combinando: día de semana, fin de trimestre, urgencia de cashflow y patrón del cliente."
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] space-y-3">
          <h3 className="text-[14px] font-semibold">Tu situación</h3>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Importe a facturar
            </label>
            <NumberInput
              value={amount}
              onChange={setAmount}
              min={0}
              step={100}
              decimals={2}
              suffix="€"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Plazo pago cliente (días)
            </label>
            <NumberInput
              value={paymentTerms}
              onChange={setPaymentTerms}
              min={0}
              step={5}
              decimals={0}
              suffix="d"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Saldo actual
            </label>
            <NumberInput
              value={balance}
              onChange={setBalance}
              min={0}
              step={100}
              decimals={2}
              suffix="€"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Saldo mínimo deseado
            </label>
            <NumberInput
              value={minBalance}
              onChange={setMinBalance}
              min={0}
              step={100}
              decimals={2}
              suffix="€"
            />
          </div>
        </div>

        <div className="space-y-3">
          <KpiTrend
            label="Mejor día de emisión"
            value={<span className="font-mono">{r.bestIssueDate}</span>}
          />
          <KpiTrend
            label="Cobro estimado"
            value={<span className="font-mono">{r.estimatedPaymentDate}</span>}
          />
          <div className="p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[12px]">
            <p className="text-[11px] text-[var(--color-text-tertiary)] uppercase tracking-wider mb-1">
              Razón
            </p>
            <p className="text-[13px]">{r.reason}</p>
          </div>
        </div>
      </div>

      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
        <h3 className="text-[14px] font-semibold mb-3">Top 3 fechas</h3>
        <div className="space-y-3">
          {r.alternatives.map((alt, i) => (
            <div
              key={alt.issueDate}
              className="flex items-start gap-3 pb-3 border-b border-[var(--color-border)] last:border-0 last:pb-0"
            >
              <Pill tone={i === 0 ? 'green' : 'gray'} size="md">
                #{i + 1}
              </Pill>
              <div className="flex-1">
                <p className="text-[14px] font-semibold font-mono">
                  {alt.issueDate} → cobro {alt.paymentDate}
                </p>
                <p className="text-[12px] text-[var(--color-text-tertiary)] mb-1">
                  Score: {alt.score}
                </p>
                {alt.pros.length > 0 && (
                  <ul className="space-y-0.5">
                    {alt.pros.map((p, i) => (
                      <li
                        key={i}
                        className="text-[12.5px] text-[var(--color-text-secondary)] flex items-start gap-1.5"
                      >
                        <CheckCircle2 className="w-3 h-3 mt-1 text-[var(--color-green)]" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {alt.cons.length > 0 && (
                  <ul className="space-y-0.5">
                    {alt.cons.map((c, i) => (
                      <li
                        key={i}
                        className="text-[12.5px] text-[var(--color-text-secondary)] flex items-start gap-1.5"
                      >
                        <XCircle className="w-3 h-3 mt-1 text-[var(--color-red)]" />
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </LabPageShell>
  );
}
