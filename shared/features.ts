// ============================================================================
// shared/features.ts — Mapa de features × planes Gainora
// ============================================================================
// PLAN_MARATON ola 7.2 — fuente única de verdad de qué features incluye
// cada plan. Coincide 1:1 con project_pricing.md (memoria persistente del
// CEO). Importable desde server (middleware requireFeature) y client (hook
// useFlag).
//
// Si cambias algo aquí: actualiza también project_pricing.md.
// ============================================================================

export type Plan = 'FREE' | 'ESSENTIAL' | 'PRO' | 'MAX';

export const PLAN_ORDER: Record<Plan, number> = {
  FREE: 0,
  ESSENTIAL: 1,
  PRO: 2,
  MAX: 3,
};

/**
 * Features booleanas — el plan las incluye o no. Sin matices de cantidad.
 */
export type BooleanFeature =
  | 'tax-summary' // 303/130 — todos los planes
  | 'fiscal-calendar' // calendario AEAT con avisos
  | 'breakdown-tracing' // ver-desglose de cada número fiscal
  | 'import-excel' // importar Holded/Excel
  | 'extended-models' // 390/349/347/111/115/100
  | 'pdf-templates' // plantillas factura personalizadas
  | 'recurring-invoices' // facturas recurrentes
  | 'invoice-attachments' // adjuntos a factura
  | 'pre-deadline-reminders' // recordatorios cliente
  | 'ai-assistant' // asistente IA (límite por plan, ver LIMITS)
  | 'verifactu-real' // envío SOAP AEAT
  | 'ticketbai' // TicketBAI Euskadi
  | 'cashflow-prediction' // predicción cashflow
  | 'fiscal-opportunities' // detección oportunidades
  | 'business-health-score' // score salud negocio
  | 'bank-csv-reconcile' // conciliación CSV bancario
  | 'asesor-mode' // multi-cliente desde 1 cuenta
  | 'white-label'; // marca asesoría

/**
 * Features cuantitativas — el plan da un límite (Infinity = sin tope).
 */
export type QuantitativeFeature =
  | 'invoices-per-month'
  | 'clients'
  | 'ai-questions-per-month'
  | 'storage-mb'
  | 'asesor-clients';

export const BOOLEAN_FEATURES: Record<BooleanFeature, Plan[]> = {
  'tax-summary': ['FREE', 'ESSENTIAL', 'PRO', 'MAX'],
  'fiscal-calendar': ['FREE', 'ESSENTIAL', 'PRO', 'MAX'],
  'breakdown-tracing': ['FREE', 'ESSENTIAL', 'PRO', 'MAX'],
  'import-excel': ['ESSENTIAL', 'PRO', 'MAX'],
  'extended-models': ['ESSENTIAL', 'PRO', 'MAX'],
  'pdf-templates': ['ESSENTIAL', 'PRO', 'MAX'],
  'recurring-invoices': ['ESSENTIAL', 'PRO', 'MAX'],
  'invoice-attachments': ['ESSENTIAL', 'PRO', 'MAX'],
  'pre-deadline-reminders': ['ESSENTIAL', 'PRO', 'MAX'],
  'ai-assistant': ['ESSENTIAL', 'PRO', 'MAX'], // FREE no tiene
  'verifactu-real': ['PRO', 'MAX'],
  ticketbai: ['PRO', 'MAX'],
  'cashflow-prediction': ['PRO', 'MAX'],
  'fiscal-opportunities': ['PRO', 'MAX'],
  'business-health-score': ['PRO', 'MAX'],
  'bank-csv-reconcile': ['PRO', 'MAX'],
  'asesor-mode': ['MAX'],
  'white-label': ['MAX'],
};

export const QUANTITATIVE_LIMITS: Record<QuantitativeFeature, Record<Plan, number>> = {
  'invoices-per-month': {
    FREE: 5,
    ESSENTIAL: Infinity,
    PRO: Infinity,
    MAX: Infinity,
  },
  clients: {
    FREE: 3,
    ESSENTIAL: Infinity,
    PRO: Infinity,
    MAX: Infinity,
  },
  'ai-questions-per-month': {
    FREE: 0,
    ESSENTIAL: 10,
    PRO: Infinity,
    MAX: Infinity,
  },
  'storage-mb': {
    FREE: 100,
    ESSENTIAL: 5 * 1024,
    PRO: 20 * 1024,
    MAX: 100 * 1024,
  },
  'asesor-clients': {
    FREE: 0,
    ESSENTIAL: 0,
    PRO: 0,
    MAX: 50,
  },
};

/**
 * Devuelve true si el plan incluye la feature booleana.
 */
export function planHasFeature(plan: Plan, feature: BooleanFeature): boolean {
  return BOOLEAN_FEATURES[feature].includes(plan);
}

/**
 * Devuelve el límite del plan para una feature cuantitativa.
 */
export function planLimitFor(plan: Plan, feature: QuantitativeFeature): number {
  return QUANTITATIVE_LIMITS[feature][plan];
}

export interface LimitCheckResult {
  used: number;
  limit: number;
  remaining: number;
  allowed: boolean;
}

/**
 * Comprueba si el uso actual queda por debajo del límite del plan.
 * `Infinity` siempre da `allowed=true` y `remaining=Infinity`.
 */
export function checkLimit(
  plan: Plan,
  feature: QuantitativeFeature,
  used: number,
): LimitCheckResult {
  const limit = planLimitFor(plan, feature);
  const remaining = limit - used;
  return {
    used,
    limit,
    remaining,
    allowed: used < limit,
  };
}

/**
 * Lista todas las features booleanas que tiene un plan — para construir
 * la respuesta `/v1/me/features` cuando se implemente el endpoint.
 */
export function listFeaturesForPlan(plan: Plan): Record<BooleanFeature, boolean> {
  const out = {} as Record<BooleanFeature, boolean>;
  for (const feature of Object.keys(BOOLEAN_FEATURES) as BooleanFeature[]) {
    out[feature] = planHasFeature(plan, feature);
  }
  return out;
}

/**
 * Compara dos planes — útil para "necesitas upgradear a X".
 */
export function isPlanAtLeast(plan: Plan, minimum: Plan): boolean {
  return PLAN_ORDER[plan] >= PLAN_ORDER[minimum];
}

/**
 * Devuelve el plan mínimo que incluye la feature — para mensajes
 * "esta feature requiere plan X".
 */
export function minPlanFor(feature: BooleanFeature): Plan {
  const plans = BOOLEAN_FEATURES[feature];
  let min: Plan = 'MAX';
  for (const p of plans) {
    if (PLAN_ORDER[p] < PLAN_ORDER[min]) min = p;
  }
  return min;
}
