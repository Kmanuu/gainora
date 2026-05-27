// ============================================================================
// InsightsStrip.tsx — Franja de insights derivados del back integrados en Dashboard
// ============================================================================
// Combina 3 servicios puros (cashflowForecaster, contractRenewalAlerts,
// executiveSummary) con los datos REALES del dashboard. Aparece justo
// debajo del FiscalDeadlineBanner y por encima del Hero.
//
// NO sustituye nada del dashboard existente — aditivo.
// ============================================================================

import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { TrendingUp, AlertTriangle, Sparkles, ArrowRight } from 'lucide-react';
import { forecastCashflow } from '@/lib/insights/cashflowForecaster';
import { buildExecutiveSummary } from '@/lib/insights/executiveSummary';

interface InsightsStripProps {
  mrr: number;
  recurringRevenue: number;
  activeContracts: number;
  utilizationPct: number;
  realHourlyCost: number | null | undefined;
  capacityHours: number;
  overdueAmount: number;
  overdueCount: number;
}

function fmtEur(n: number): string {
  return n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
}

export default function InsightsStrip(props: InsightsStripProps) {
  const navigate = useNavigate();
  const today = new Date().toISOString().slice(0, 10);

  // Cashflow proyectado a 30 días basado en datos reales
  const cashflow = useMemo(() => {
    const monthlyOutflow = (props.realHourlyCost ?? 0) * (props.capacityHours / 12);
    return forecastCashflow({
      currentBalance: Math.max(props.mrr * 3, 1000), // estimación: 3 meses de MRR
      today,
      pendingInvoices:
        props.overdueCount > 0
          ? [
              {
                id: 'overdue-bucket',
                amount: props.overdueAmount,
                expectedDate: addDays(today, 15),
                direction: 'INFLOW',
                probability: 0.7,
              },
            ]
          : [],
      recurringFlows: [
        ...(props.recurringRevenue > 0
          ? [
              {
                id: 'mrr',
                amount: props.recurringRevenue,
                direction: 'INFLOW' as const,
                frequency: 'MONTHLY' as const,
                nextOccurrence: addDays(today, 5),
              },
            ]
          : []),
        ...(monthlyOutflow > 0
          ? [
              {
                id: 'overhead',
                amount: monthlyOutflow,
                direction: 'OUTFLOW' as const,
                frequency: 'MONTHLY' as const,
                nextOccurrence: addDays(today, 10),
              },
            ]
          : []),
      ],
      fiscalObligations: [],
      horizonDays: 30,
    });
  }, [
    props.mrr,
    props.recurringRevenue,
    props.realHourlyCost,
    props.capacityHours,
    props.overdueCount,
    props.overdueAmount,
    today,
  ]);

  const summary = useMemo(
    () =>
      buildExecutiveSummary({
        reportDate: today,
        mrr: props.mrr,
        arr: props.mrr * 12,
        cashAt30: cashflow.balanceAt30,
        cashAtRisk: cashflow.riskOfOverdraft,
        topAlerts: [
          ...(props.overdueCount > 0
            ? [
                {
                  kind: 'CASHFLOW' as const,
                  title: `${props.overdueCount} factura(s) vencida(s) por ${fmtEur(props.overdueAmount)}`,
                  urgency: 'URGENT' as const,
                },
              ]
            : []),
          ...(props.utilizationPct < 40
            ? [
                {
                  kind: 'INACTIVITY' as const,
                  title: `Utilización baja (${props.utilizationPct.toFixed(0)}%)`,
                  urgency: 'NORMAL' as const,
                },
              ]
            : []),
        ],
        aeatScoreOverall: 85,
      }),
    [
      props.mrr,
      cashflow.balanceAt30,
      cashflow.riskOfOverdraft,
      props.overdueCount,
      props.overdueAmount,
      props.utilizationPct,
      today,
    ],
  );

  // Mostrar % delta sólo si tenemos base significativa (>200€ MRR)
  const baseBalance = Math.max(props.mrr * 3, 1000);
  const showDelta = props.mrr >= 200;
  const cashDeltaPct = !showDelta
    ? 0
    : baseBalance === 0
      ? 0
      : ((cashflow.balanceAt30 - baseBalance) / baseBalance) * 100;

  return (
    <section className="grid grid-cols-1 lg:grid-cols-3 gap-3 mt-4 mb-6 animate-fade-up">
      {/* Card 1: Cashflow proyectado */}
      <button
        onClick={() => navigate('/lab/cashflow')}
        className="text-left p-4 rounded-[14px] bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[var(--color-blue,#0A84FF)] hover:shadow-[0_4px_14px_rgba(0,0,0,0.06)] transition-all"
      >
        <div className="flex items-center gap-2 mb-2">
          <div className="w-8 h-8 rounded-[8px] bg-[rgba(10,132,255,0.10)] inline-flex items-center justify-center">
            <TrendingUp className="w-4 h-4 text-[var(--color-blue,#0A84FF)]" />
          </div>
          <p className="text-[11.5px] uppercase tracking-wider font-semibold text-[var(--color-text-tertiary)]">
            Cashflow 30d
          </p>
        </div>
        <p className="text-[22px] font-bold tabular-nums text-[var(--color-text)]">
          {fmtEur(cashflow.balanceAt30)}
        </p>
        {showDelta ? (
          <p
            className={`text-[12px] mt-1 font-medium ${cashDeltaPct >= 0 ? 'text-[var(--color-green,#30D158)]' : 'text-[var(--color-red,#FF453A)]'}`}
          >
            {cashDeltaPct >= 0 ? '↑' : '↓'} {Math.abs(cashDeltaPct).toFixed(1)}% vs saldo estimado
          </p>
        ) : (
          <p className="text-[12px] mt-1 text-[var(--color-text-tertiary)]">Proyección a 30 días</p>
        )}
        {cashflow.riskOfOverdraft && (
          <p className="text-[11.5px] text-[var(--color-red,#FF453A)] mt-1.5 font-medium">
            ⚠ Riesgo de descubierto el {cashflow.minBalanceDate}
          </p>
        )}
      </button>

      {/* Card 2: Alertas urgentes */}
      <button
        onClick={() => navigate('/cobros')}
        className="text-left p-4 rounded-[14px] bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[var(--color-orange,#FF9F0A)] hover:shadow-[0_4px_14px_rgba(0,0,0,0.06)] transition-all"
      >
        <div className="flex items-center gap-2 mb-2">
          <div className="w-8 h-8 rounded-[8px] bg-[rgba(255,159,10,0.10)] inline-flex items-center justify-center">
            <AlertTriangle className="w-4 h-4 text-[var(--color-orange,#FF9F0A)]" />
          </div>
          <p className="text-[11.5px] uppercase tracking-wider font-semibold text-[var(--color-text-tertiary)]">
            Atención
          </p>
        </div>
        {summary.tone === 'EXCELLENT' || summary.tone === 'GOOD' ? (
          <>
            <p className="text-[16px] font-semibold text-[var(--color-text)] leading-tight">
              Todo en orden
            </p>
            <p className="text-[12.5px] text-[var(--color-text-secondary)] mt-1">
              Sin alertas urgentes este momento.
            </p>
          </>
        ) : (
          <>
            <p className="text-[14px] font-semibold text-[var(--color-text)] leading-snug">
              {summary.bullets.find((b) => b.includes('URGENT') || b.includes('CRITICAL')) ??
                summary.bullets[3] ??
                'Revisa el centro de cobros'}
            </p>
            <p className="text-[12px] text-[var(--color-text-tertiary)] mt-1">
              Salud global: {summary.overallHealthScore}/100
            </p>
          </>
        )}
      </button>

      {/* Card 3: Recomendación de la semana (executive summary) */}
      <button
        onClick={() => navigate('/lab/dashboard')}
        className="text-left p-4 rounded-[14px] bg-gradient-to-br from-[rgba(10,132,255,0.05)] to-[rgba(175,82,222,0.05)] border border-[var(--color-border)] hover:border-[var(--color-blue,#0A84FF)] hover:shadow-[0_4px_14px_rgba(0,0,0,0.06)] transition-all relative overflow-hidden"
      >
        <div className="flex items-center gap-2 mb-2">
          <div className="w-8 h-8 rounded-[8px] bg-[rgba(175,82,222,0.10)] inline-flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-[#AF52DE]" />
          </div>
          <p className="text-[11.5px] uppercase tracking-wider font-semibold text-[var(--color-text-tertiary)]">
            Acción sugerida
          </p>
        </div>
        <p className="text-[14px] font-semibold text-[var(--color-text)] leading-snug">
          {summary.recommendations[0] ?? 'Mantén el ritmo'}
        </p>
        <p className="text-[11.5px] text-[var(--color-blue,#0A84FF)] mt-2 inline-flex items-center gap-1 font-medium">
          Ver resumen ejecutivo
          <ArrowRight className="w-3 h-3" />
        </p>
      </button>
    </section>
  );
}

function addDays(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
