// ============================================================================
// InvoicesHeaderStats.tsx — KPIs de cartera de facturas
// ============================================================================
// 4 mini-cards: facturado este mes, pendientes de cobro, vencidas, ratio cobro.
// ============================================================================

import { useMemo } from 'react';
import { Receipt, Clock, AlertOctagon, TrendingUp } from 'lucide-react';

interface InvoiceLite {
  id: string;
  status?: string | null;
  total?: number | string | null;
  issuedAt?: string | null;
  dueDate?: string | null;
  paidAt?: string | null;
}

interface Props {
  invoices: InvoiceLite[];
}

function toNum(v: number | string | null | undefined): number {
  if (v == null) return 0;
  return typeof v === 'string' ? parseFloat(v) : v;
}

function fmtEur(n: number): string {
  return n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
}

export default function InvoicesHeaderStats({ invoices }: Props) {
  const stats = useMemo(() => {
    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const today = now.toISOString().slice(0, 10);

    let monthIssued = 0;
    let pending = 0;
    let pendingAmt = 0;
    let overdue = 0;
    let overdueAmt = 0;
    let totalEmitted = 0;
    let totalPaid = 0;

    for (const inv of invoices) {
      const amount = toNum(inv.total);
      const status = inv.status?.toUpperCase();

      if (status === 'ISSUED' || status === 'PAID') {
        const issued = inv.issuedAt ? new Date(inv.issuedAt) : null;
        if (issued && issued >= thisMonthStart) {
          monthIssued += amount;
        }
        totalEmitted += amount;
      }

      if (status === 'PAID') {
        totalPaid += amount;
      }

      if (status === 'ISSUED') {
        pending++;
        pendingAmt += amount;
        if (inv.dueDate && inv.dueDate < today) {
          overdue++;
          overdueAmt += amount;
        }
      }
    }

    const collectRatio = totalEmitted > 0 ? (totalPaid / totalEmitted) * 100 : 0;

    return { monthIssued, pending, pendingAmt, overdue, overdueAmt, collectRatio };
  }, [invoices]);

  if (invoices.length === 0) return null;

  return (
    <section className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6 animate-fade-up stagger-1">
      <StatCard
        icon={<Receipt className="w-4 h-4" />}
        iconBg="rgba(10,132,255,0.10)"
        iconColor="var(--color-blue,#0A84FF)"
        label="Facturado este mes"
        value={fmtEur(stats.monthIssued)}
        hint="emitidas o pagadas"
      />
      <StatCard
        icon={<Clock className="w-4 h-4" />}
        iconBg="rgba(255,159,10,0.10)"
        iconColor="var(--color-orange,#FF9F0A)"
        label="Pendientes cobro"
        value={`${stats.pending}`}
        hint={fmtEur(stats.pendingAmt)}
      />
      <StatCard
        icon={<AlertOctagon className="w-4 h-4" />}
        iconBg="rgba(255,69,58,0.10)"
        iconColor="var(--color-red,#FF453A)"
        label="Vencidas"
        value={`${stats.overdue}`}
        hint={stats.overdue > 0 ? fmtEur(stats.overdueAmt) : 'al día ✓'}
      />
      <StatCard
        icon={<TrendingUp className="w-4 h-4" />}
        iconBg="rgba(48,209,88,0.10)"
        iconColor="var(--color-green,#30D158)"
        label="Ratio cobro"
        value={`${stats.collectRatio.toFixed(0)}%`}
        hint="pagadas / emitidas histórico"
      />
    </section>
  );
}

function StatCard({
  icon,
  iconBg,
  iconColor,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="p-3 sm:p-4 rounded-[14px] bg-[var(--color-surface)] border border-[var(--color-border)]">
      <div className="flex items-center gap-2 mb-2">
        <div
          className="w-7 h-7 rounded-[8px] inline-flex items-center justify-center shrink-0"
          style={{ background: iconBg, color: iconColor }}
        >
          {icon}
        </div>
        <p className="text-[10.5px] uppercase tracking-wider font-semibold text-[var(--color-text-tertiary)] truncate">
          {label}
        </p>
      </div>
      <p className="text-[20px] font-bold tabular-nums text-[var(--color-text)] leading-none">
        {value}
      </p>
      <p className="text-[11.5px] text-[var(--color-text-tertiary)] mt-1.5 truncate">{hint}</p>
    </div>
  );
}
