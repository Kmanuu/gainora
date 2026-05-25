// ============================================================================
// yearEndOptimizer.ts — Optimizaciones fiscales fin de año (noviembre-diciembre)
// ============================================================================
// PLAN_UNICIDAD Ola U1.4 — feature única: el último trimestre del año,
// Gainora sugiere acciones legales que reducen el IRPF del año natural.
// NINGÚN competidor lo hace proactivo. Anfix tiene un módulo manual.
//
// Función pura: recibe snapshot del usuario y devuelve sugerencias
// concretas con ahorro estimado en €.
// ============================================================================

export interface YearEndInput {
  /** Año fiscal en curso */
  year: number;
  /** Fecha actual (default new Date()) */
  today?: Date;
  /** Ingresos netos acumulados (€) */
  netIncomeYTD: number;
  /** Gastos deducibles acumulados (€) */
  deductibleExpensesYTD: number;
  /** Tasa marginal IRPF estimada (0.24-0.45) */
  marginalIrpfRate: number;
  /** Ya invertido en plan de pensiones este año (€) */
  pensionPlanContributionYTD: number;
  /** Ya donado a ONG este año (€) */
  donationsYTD: number;
  /** Edad del autónomo — para plan pensiones (límite cambia) */
  age?: number;
  /** Si tiene >=3 años como autónomo (caduca retención 7%) */
  yearsAsFreelance: number;
  /** Tiene local alquilado en propiedad (deducción amortización) */
  hasOwnedOffice: boolean;
  /** Tiene cargas familiares (hijos, ascendientes) — afecta deducciones */
  hasDependents: boolean;
}

export type Severity = 'info' | 'high-value' | 'urgent';

export interface YearEndSuggestion {
  ruleId: string;
  severity: Severity;
  title: string;
  body: string;
  /** Ahorro estimado en € si se aplica */
  estimatedSavingsEur: number;
  /** Acción concreta sugerida */
  suggestedAction: string;
  /** Cita normativa */
  reference: string;
  /** Fecha límite para aplicar */
  deadline: string;
}

// Constantes 2026 (revisar cada año)
const PENSION_PLAN_LIMIT_INDIVIDUAL = 1500;
const PENSION_PLAN_LIMIT_AGE_50_PLUS = 1500; // mismo límite tras reforma 2022
const DONATION_FIRST_TIER_LIMIT = 250;
const DONATION_FIRST_TIER_RATE = 0.8;
const DONATION_REST_TIER_RATE = 0.4;

function isYearEndWindow(today: Date): boolean {
  const month = today.getMonth() + 1;
  return month >= 11; // noviembre y diciembre
}

function daysToYearEnd(today: Date): number {
  const yearEnd = new Date(today.getFullYear(), 11, 31);
  return Math.max(0, Math.ceil((yearEnd.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));
}

// Reglas

function pensionPlanRule(input: YearEndInput): YearEndSuggestion | null {
  const limit =
    input.age && input.age >= 50 ? PENSION_PLAN_LIMIT_AGE_50_PLUS : PENSION_PLAN_LIMIT_INDIVIDUAL;
  const remaining = limit - input.pensionPlanContributionYTD;
  if (remaining <= 100) return null;
  const savings = remaining * input.marginalIrpfRate;
  return {
    ruleId: 'pension-plan',
    severity: 'high-value',
    title: 'Plan de pensiones — quedan hueco hasta el límite',
    body: `Te queda capacidad de ${remaining.toFixed(0)}€ para aportar al plan de pensiones este año (límite anual ${limit}€). Con tu tasa marginal del ${(input.marginalIrpfRate * 100).toFixed(0)}%, te ahorrarías ~${savings.toFixed(0)}€ de IRPF.`,
    estimatedSavingsEur: savings,
    suggestedAction:
      'Habla con tu banco o gestora de pensiones antes del 31 de diciembre. Aportación deducible directamente en la renta de este año.',
    reference: 'Art. 51 LIRPF — reducción base imponible plan pensiones',
    deadline: `${input.year}-12-31`,
  };
}

function donationRule(input: YearEndInput): YearEndSuggestion | null {
  // Cualquier donación adicional ayuda — sugerimos primer tramo
  const firstTierRemaining = Math.max(0, DONATION_FIRST_TIER_LIMIT - input.donationsYTD);
  if (firstTierRemaining < 50) return null;
  // Donar 100€ deduce 80€
  const exampleDonation = Math.min(100, firstTierRemaining);
  const savings = exampleDonation * DONATION_FIRST_TIER_RATE;
  return {
    ruleId: 'donation-first-tier',
    severity: 'info',
    title: 'Donación a ONG — 80% deducible primeros 250€',
    body: `Si donas a una ONG inscrita en el Censo, los primeros 250€/año tienen deducción del 80%. Has donado ${input.donationsYTD.toFixed(0)}€. Quedan ${firstTierRemaining.toFixed(0)}€ con esa deducción privilegiada.`,
    estimatedSavingsEur: savings,
    suggestedAction: `Donar ${exampleDonation}€ a una ONG del Censo (revisa MITECO) te deducirá ${savings.toFixed(0)}€ en la próxima renta.`,
    reference: 'Ley 49/2002 — incentivos fiscales mecenazgo',
    deadline: `${input.year}-12-31`,
  };
}

function advanceExpensesRule(input: YearEndInput): YearEndSuggestion | null {
  // Si tienes margen alto este año (>ratio del 65% net/income), considera
  // adelantar gastos previstos para Q1 del año siguiente (suscripciones,
  // formación, herramientas).
  if (input.netIncomeYTD <= 0) return null;
  const ratio = input.deductibleExpensesYTD / input.netIncomeYTD;
  if (ratio > 0.5) return null; // ya tienes muchos gastos
  if (input.netIncomeYTD < 20000) return null; // a baja base no es eficiente
  const exampleAdvance = 1000;
  const savings = exampleAdvance * input.marginalIrpfRate;
  return {
    ruleId: 'advance-expenses',
    severity: 'high-value',
    title: 'Adelanta gastos previstos para Q1 del próximo año',
    body: `Llevas alta facturación (${input.netIncomeYTD.toFixed(0)}€) con pocos gastos (${(ratio * 100).toFixed(0)}% del ingreso). Si tienes compras previstas para enero (software, formación, móvil, ordenador), adelantarlas a este año baja tu IRPF.`,
    estimatedSavingsEur: savings,
    suggestedAction: `Cada ${exampleAdvance}€ adelantado te ahorra ~${savings.toFixed(0)}€ de IRPF.`,
    reference: 'Art. 28 LIRPF — gastos deducibles en estimación directa',
    deadline: `${input.year}-12-31`,
  };
}

function deferIncomeRule(input: YearEndInput): YearEndSuggestion | null {
  // Si te has pasado del tramo anterior por poco, considera diferir
  // facturación de fin de año si la operación lo permite legalmente.
  // Atención: criterio de devengo prima — solo si la prestación NO se
  // ha completado todavía.
  if (input.netIncomeYTD < 30000) return null;
  // Tramos IRPF 2026 aproximados: 12.450 / 20.200 / 35.200 / 60.000 / 300.000
  const tramoBoundaries = [12450, 20200, 35200, 60000];
  for (const boundary of tramoBoundaries) {
    const overflow = input.netIncomeYTD - boundary;
    if (overflow > 0 && overflow < 3000) {
      const savings = overflow * 0.07; // diferencia entre tramos ~7%
      return {
        ruleId: `defer-income-${boundary}`,
        severity: 'info',
        title: 'Estás cerca de un tramo IRPF superior',
        body: `Llevas ${input.netIncomeYTD.toFixed(0)}€ netos — has cruzado el tramo de ${boundary.toLocaleString('es-ES')}€ por solo ${overflow.toFixed(0)}€. Si tienes facturas pendientes de cobro cuyo devengo legítimo es enero, no las adelantes.`,
        estimatedSavingsEur: savings,
        suggestedAction:
          'Solo si la prestación NO está completa, considera retrasar fecha emisión a enero. NO hagas backdating ilegal.',
        reference: 'Art. 14 LIRPF — imputación temporal de ingresos',
        deadline: `${input.year}-12-31`,
      };
    }
  }
  return null;
}

function freelanceRetentionRule(input: YearEndInput): YearEndSuggestion | null {
  if (input.yearsAsFreelance < 2 || input.yearsAsFreelance > 3) return null;
  return {
    ruleId: 'freelance-retention-warning',
    severity: 'urgent',
    title: 'Tu retención reducida al 7% se acaba',
    body: `Llevas ${input.yearsAsFreelance} años como autónomo. La retención reducida del 7% para nuevos autónomos termina al cumplir 3 años (Art. 95.1 RIRPF). En tus próximas facturas, deberás aplicar 15%.`,
    estimatedSavingsEur: 0,
    suggestedAction:
      'Avisa a tus clientes recurrentes del cambio de retención. Modifica plantillas de factura.',
    reference: 'Art. 95.1 RIRPF — retención reducida nuevos autónomos',
    deadline: `${input.year}-12-31`,
  };
}

function dependentsRule(input: YearEndInput): YearEndSuggestion | null {
  if (!input.hasDependents) return null;
  return {
    ruleId: 'dependents-deduction-review',
    severity: 'info',
    title: 'Revisa deducciones por cargas familiares',
    body: 'Tienes cargas familiares declaradas (hijos o ascendientes). Las deducciones por descendientes pueden ascender a 2.400€/año el primero. Confirma que las has aplicado en la última renta.',
    estimatedSavingsEur: 600, // estimación conservadora
    suggestedAction:
      'Revisa con tu asesor o desde la sede AEAT que las deducciones por mínimos personales y familiares estén aplicadas al máximo.',
    reference: 'Art. 56-61 LIRPF — mínimos personales y familiares',
    deadline: `${input.year + 1}-06-30`,
  };
}

const ALL_RULES = [
  pensionPlanRule,
  donationRule,
  advanceExpensesRule,
  deferIncomeRule,
  freelanceRetentionRule,
  dependentsRule,
] as const;

/**
 * Genera sugerencias de optimización fin de año.
 * Solo dispara en noviembre-diciembre (ventana eficaz para actuar).
 */
export function suggestYearEndOptimizations(input: YearEndInput): YearEndSuggestion[] {
  const today = input.today ?? new Date();
  if (!isYearEndWindow(today)) return [];

  const suggestions: YearEndSuggestion[] = [];
  for (const rule of ALL_RULES) {
    const s = rule(input);
    if (s) suggestions.push(s);
  }

  // Ordenar por ahorro estimado descendente
  return suggestions.sort((a, b) => b.estimatedSavingsEur - a.estimatedSavingsEur);
}

/**
 * Mensaje resumen de cuánto se puede ahorrar en total.
 */
export function buildYearEndSummary(
  suggestions: YearEndSuggestion[],
  today: Date = new Date(),
): string {
  if (suggestions.length === 0) {
    return 'Ya estás bien optimizado fiscalmente para este año. Sigue así.';
  }
  const total = suggestions.reduce((s, x) => s + x.estimatedSavingsEur, 0);
  const days = daysToYearEnd(today);
  return `Te quedan ${days} días para optimizar tu IRPF de este año. Aplicando todas las sugerencias podrías ahorrarte hasta ${total.toFixed(0)}€. La mayoría tiene tope el 31 de diciembre.`;
}
