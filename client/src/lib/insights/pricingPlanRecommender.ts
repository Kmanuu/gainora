// ============================================================================
// pricingPlanRecommender.ts — Recomienda plan según uso real
// ============================================================================
// Mira lo que el usuario USA actualmente (facturas/mes, clientes, features) y
// le dice "deberías estar en el plan X porque…". Justifica con razones
// concretas para no parecer un upsell agresivo.
//
// Planes Gainora (project_pricing.md, 2026-05-21):
//   Free     → 0 €/mes      — 5 facturas/mes, 10 clientes
//   Essential→ 9,90 €/mes   — 50 fact/mes, ilimitados clientes, AEAT
//   Pro      → 19,90 €/mes  — ilimitado, IA insights, banking, marketplace
//   Max      → 49,90 €/mes  — todo + multi-tenant para asesor B2B2C
// ============================================================================

export type PlanSlug = 'free' | 'essential' | 'pro' | 'max';

export interface UsageMetrics {
  /** Facturas emitidas mes vigente. */
  invoicesThisMonth: number;
  /** Clientes activos (con al menos 1 factura en últimos 6 meses). */
  activeClients: number;
  /** Si tiene importaciones bancarias activas. */
  hasBankImports: boolean;
  /** Si usa IA insights (queries asesor/etc). */
  usesAiInsights: boolean;
  /** Si tiene contratos recurrentes. */
  hasRecurringContracts: boolean;
  /** Si presenta modelos AEAT desde Gainora. */
  filesAeatModels: boolean;
  /** Modo asesor B2B2C activo (gestor con N clientes). */
  isAdvisorMode: boolean;
  /** Número clientes en cartera si advisor mode. */
  managedSubAccounts?: number;
  /** Si exporta data para asesor externo. */
  exportsForExternalAdvisor: boolean;
}

export interface PlanLimits {
  invoicesPerMonth: number | null; // null = ilimitado
  clients: number | null;
  hasAeat: boolean;
  hasBanking: boolean;
  hasAi: boolean;
  hasMarketplace: boolean;
  hasAdvisorMode: boolean;
}

export const PLANS: Record<PlanSlug, { name: string; priceMonthly: number; limits: PlanLimits }> = {
  free: {
    name: 'Free',
    priceMonthly: 0,
    limits: {
      invoicesPerMonth: 5,
      clients: 10,
      hasAeat: false,
      hasBanking: false,
      hasAi: false,
      hasMarketplace: false,
      hasAdvisorMode: false,
    },
  },
  essential: {
    name: 'Essential',
    priceMonthly: 9.9,
    limits: {
      invoicesPerMonth: 50,
      clients: null,
      hasAeat: true,
      hasBanking: false,
      hasAi: false,
      hasMarketplace: false,
      hasAdvisorMode: false,
    },
  },
  pro: {
    name: 'Pro',
    priceMonthly: 19.9,
    limits: {
      invoicesPerMonth: null,
      clients: null,
      hasAeat: true,
      hasBanking: true,
      hasAi: true,
      hasMarketplace: true,
      hasAdvisorMode: false,
    },
  },
  max: {
    name: 'Max',
    priceMonthly: 49.9,
    limits: {
      invoicesPerMonth: null,
      clients: null,
      hasAeat: true,
      hasBanking: true,
      hasAi: true,
      hasMarketplace: true,
      hasAdvisorMode: true,
    },
  },
};

export interface PlanRecommendation {
  currentPlan: PlanSlug;
  recommendedPlan: PlanSlug;
  /** UPGRADE / DOWNGRADE / STAY. */
  action: 'UPGRADE' | 'DOWNGRADE' | 'STAY';
  /** Razones concretas por las que recomendamos esto. */
  reasons: string[];
  /** Importe extra/menos al mes. */
  monthlyDelta: number;
  /** "Ahorro si pagas anual" recomendado (20% off). */
  annualSavings?: number;
}

// ---- API ------------------------------------------------------------------

function fitsPlan(usage: UsageMetrics, plan: PlanSlug): { ok: boolean; reasonsAgainst: string[] } {
  const limits = PLANS[plan].limits;
  const against: string[] = [];

  if (limits.invoicesPerMonth !== null && usage.invoicesThisMonth > limits.invoicesPerMonth) {
    against.push(
      `Emites ${usage.invoicesThisMonth} facturas/mes, supera el límite ${limits.invoicesPerMonth} del plan ${PLANS[plan].name}.`,
    );
  }
  if (limits.clients !== null && usage.activeClients > limits.clients) {
    against.push(`Tienes ${usage.activeClients} clientes activos, supera ${limits.clients}.`);
  }
  if (usage.filesAeatModels && !limits.hasAeat) {
    against.push(`Presentas modelos AEAT — requiere plan con módulo AEAT.`);
  }
  if (usage.hasBankImports && !limits.hasBanking) {
    against.push(`Usas importación bancaria — requiere plan Pro o superior.`);
  }
  if (usage.usesAiInsights && !limits.hasAi) {
    against.push(`Usas IA insights — requiere plan Pro o superior.`);
  }
  if (usage.isAdvisorMode && !limits.hasAdvisorMode) {
    against.push(`Modo asesor B2B2C requiere plan Max.`);
  }
  return { ok: against.length === 0, reasonsAgainst: against };
}

export function recommendPlan(usage: UsageMetrics, currentPlan: PlanSlug): PlanRecommendation {
  const order: PlanSlug[] = ['free', 'essential', 'pro', 'max'];

  // Buscar el plan MÁS BARATO que cubra el uso actual
  let recommended: PlanSlug = 'free';
  const reasons: string[] = [];
  for (const plan of order) {
    const fit = fitsPlan(usage, plan);
    if (fit.ok) {
      recommended = plan;
      break;
    }
    // Si no cabe, las razones de esta iteración son razones para subir
    reasons.push(...fit.reasonsAgainst);
  }

  // Si el recommended === current → STAY
  let action: PlanRecommendation['action'];
  const currentIdx = order.indexOf(currentPlan);
  const recIdx = order.indexOf(recommended);
  if (recIdx > currentIdx) action = 'UPGRADE';
  else if (recIdx < currentIdx) action = 'DOWNGRADE';
  else action = 'STAY';

  // Pulir razones — quitar duplicados, quedarnos con las del nivel inmediato
  const uniqueReasons = [...new Set(reasons)];
  let displayReasons: string[];
  if (action === 'STAY') {
    displayReasons = [`El plan ${PLANS[currentPlan].name} cubre tu uso actual.`];
  } else if (action === 'UPGRADE') {
    displayReasons = uniqueReasons.slice(0, 4);
    if (displayReasons.length === 0) {
      displayReasons = ['Tu uso justifica un plan superior.'];
    }
  } else {
    displayReasons = [
      `Tu uso actual cabe en ${PLANS[recommended].name} — ahorrarías ${(PLANS[currentPlan].priceMonthly - PLANS[recommended].priceMonthly).toFixed(2)} €/mes.`,
    ];
  }

  const monthlyDelta = PLANS[recommended].priceMonthly - PLANS[currentPlan].priceMonthly;
  // Anual: 20% off
  const annualPriceMonthlyEquivalent = PLANS[recommended].priceMonthly * 0.8;
  const annualSavings = (PLANS[recommended].priceMonthly - annualPriceMonthlyEquivalent) * 12;

  return {
    currentPlan,
    recommendedPlan: recommended,
    action,
    reasons: displayReasons,
    monthlyDelta: Math.round(monthlyDelta * 100) / 100,
    annualSavings: Math.round(annualSavings * 100) / 100,
  };
}
