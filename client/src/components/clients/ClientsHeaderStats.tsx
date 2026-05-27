// ============================================================================
// ClientsHeaderStats.tsx — KPIs de cartera de clientes
// ============================================================================
// 4 mini-cards con stats útiles: Total, Con contrato activo, Sin contrato,
// Nuevos últimos 30 días. Calculados client-side desde la lista ya cargada.
// ============================================================================

import { useMemo } from 'react';
import { Users, FileCheck, AlertCircle, Sparkles } from 'lucide-react';

interface ClientLite {
  id: string;
  createdAt?: string | Date;
  _count?: { contracts?: number };
}

interface Props {
  clients: ClientLite[];
}

function daysSince(date: string | Date | undefined, today: Date): number {
  if (!date) return Infinity;
  const d = typeof date === 'string' ? new Date(date) : date;
  return (today.getTime() - d.getTime()) / 86_400_000;
}

export default function ClientsHeaderStats({ clients }: Props) {
  const stats = useMemo(() => {
    const today = new Date();
    const total = clients.length;
    const withContract = clients.filter((c) => (c._count?.contracts ?? 0) > 0).length;
    const withoutContract = total - withContract;
    const newLast30 = clients.filter((c) => daysSince(c.createdAt, today) <= 30).length;
    return { total, withContract, withoutContract, newLast30 };
  }, [clients]);

  if (stats.total === 0) return null;

  return (
    <section className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6 animate-fade-up stagger-1">
      <StatCard
        icon={<Users className="w-4 h-4" />}
        iconBg="rgba(10,132,255,0.10)"
        iconColor="var(--color-blue,#0A84FF)"
        label="Total cartera"
        value={stats.total.toString()}
        hint="clientes registrados"
      />
      <StatCard
        icon={<FileCheck className="w-4 h-4" />}
        iconBg="rgba(48,209,88,0.10)"
        iconColor="var(--color-green,#30D158)"
        label="Con contrato"
        value={stats.withContract.toString()}
        hint={`${total(stats.withContract, stats.total)} del total`}
      />
      <StatCard
        icon={<AlertCircle className="w-4 h-4" />}
        iconBg="rgba(255,159,10,0.10)"
        iconColor="var(--color-orange,#FF9F0A)"
        label="Sin contrato"
        value={stats.withoutContract.toString()}
        hint="pendientes de activar"
      />
      <StatCard
        icon={<Sparkles className="w-4 h-4" />}
        iconBg="rgba(175,82,222,0.10)"
        iconColor="#AF52DE"
        label="Nuevos 30d"
        value={stats.newLast30.toString()}
        hint="añadidos último mes"
      />
    </section>
  );
}

function total(part: number, all: number): string {
  if (all === 0) return '0%';
  return `${Math.round((part / all) * 100)}%`;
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
      <p className="text-[22px] font-bold tabular-nums text-[var(--color-text)] leading-none">
        {value}
      </p>
      <p className="text-[11.5px] text-[var(--color-text-tertiary)] mt-1.5 truncate">{hint}</p>
    </div>
  );
}
