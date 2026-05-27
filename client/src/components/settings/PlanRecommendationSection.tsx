// ============================================================================
// PlanRecommendationSection.tsx — Sugiere plan óptimo según uso real
// ============================================================================

import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Crown, ArrowRight } from 'lucide-react';
import {
  recommendPlan,
  PLANS,
  type UsageMetrics,
  type PlanSlug,
} from '@/lib/insights/pricingPlanRecommender';

interface Props {
  /** Plan actual ID slug. Default 'free'. */
  currentPlan?: PlanSlug;
  /** Datos reales de uso. */
  invoicesThisMonth?: number;
  activeClients?: number;
  hasBankImports?: boolean;
  usesAiInsights?: boolean;
  hasRecurringContracts?: boolean;
  filesAeatModels?: boolean;
  isAdvisorMode?: boolean;
}

export default function PlanRecommendationSection({
  currentPlan = 'free',
  invoicesThisMonth = 0,
  activeClients = 0,
  hasBankImports = false,
  usesAiInsights = false,
  hasRecurringContracts = false,
  filesAeatModels = false,
  isAdvisorMode = false,
}: Props) {
  const navigate = useNavigate();

  const usage: UsageMetrics = {
    invoicesThisMonth,
    activeClients,
    hasBankImports,
    usesAiInsights,
    hasRecurringContracts,
    filesAeatModels,
    isAdvisorMode,
    exportsForExternalAdvisor: false,
  };

  const result = useMemo(() => recommendPlan(usage, currentPlan), [usage, currentPlan]);
  const recommended = PLANS[result.recommendedPlan];

  const actionTone =
    result.action === 'UPGRADE' ? 'blue' : result.action === 'DOWNGRADE' ? 'orange' : 'green';

  const toneColors: Record<string, { bg: string; text: string; border: string }> = {
    blue: {
      bg: 'rgba(10,132,255,0.08)',
      text: 'var(--color-blue,#0A84FF)',
      border: 'rgba(10,132,255,0.20)',
    },
    orange: {
      bg: 'rgba(255,159,10,0.08)',
      text: 'var(--color-orange,#FF9F0A)',
      border: 'rgba(255,159,10,0.20)',
    },
    green: {
      bg: 'rgba(48,209,88,0.08)',
      text: 'var(--color-green,#30D158)',
      border: 'rgba(48,209,88,0.22)',
    },
  };
  const tone = toneColors[actionTone]!;

  return (
    <div
      className="rounded-[14px] border p-5"
      style={{ background: tone.bg, borderColor: tone.border }}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-10 h-10 rounded-[10px] inline-flex items-center justify-center shrink-0"
          style={{ background: '#fff', color: tone.text }}
        >
          <Crown className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p
            className="text-[11.5px] uppercase tracking-wider font-semibold"
            style={{ color: tone.text }}
          >
            {result.action === 'STAY'
              ? 'Tu plan ideal'
              : result.action === 'UPGRADE'
                ? 'Plan recomendado'
                : 'Puedes ahorrar'}
          </p>
          <h3 className="text-[18px] font-bold text-[var(--color-text)] mt-0.5">
            {recommended.name} — {recommended.priceMonthly.toFixed(2)} €/mes
          </h3>
          <ul className="mt-3 space-y-1">
            {result.reasons.slice(0, 3).map((r, i) => (
              <li
                key={i}
                className="text-[13px] text-[var(--color-text-secondary)] flex items-start gap-2"
              >
                <span style={{ color: tone.text }} className="mt-0.5">
                  →
                </span>
                <span>{r}</span>
              </li>
            ))}
          </ul>
          {result.annualSavings !== undefined && result.annualSavings > 0 && (
            <p className="text-[12px] text-[var(--color-text-tertiary)] mt-2">
              💡 Si pagas anual ahorras {result.annualSavings.toFixed(2)} €/año (-20%)
            </p>
          )}
          <button
            onClick={() => navigate('/lab/recomendar-plan')}
            className="mt-3 text-[13px] font-semibold inline-flex items-center gap-1.5 hover:underline"
            style={{ color: tone.text }}
          >
            Configurar uso real <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
