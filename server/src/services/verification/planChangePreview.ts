// ============================================================================
// planChangePreview.ts — Preview "sin sorpresas" al cambiar de plan
// ============================================================================
// PLAN_UNICIDAD Ola U4.5 — antes de upgrade/downgrade, mostrar EXACTAMENTE:
// qué se cobra hoy, qué se cobrará el próximo periodo, prorrateo del
// periodo actual, fecha exacta del próximo cargo.
//
// Función pura. Inputs: plan actual + plan deseado + fechas + facturación
// anual o mensual.
// ============================================================================

export type Plan = 'FREE' | 'ESSENTIAL' | 'PRO' | 'MAX';
export type BillingPeriod = 'monthly' | 'yearly';

export interface PlanPrice {
  plan: Plan;
  monthly: number;
  yearly: number; // 20% descuento
}

export const PLAN_PRICES: PlanPrice[] = [
  { plan: 'FREE', monthly: 0, yearly: 0 },
  { plan: 'ESSENTIAL', monthly: 9.9, yearly: 9.9 * 12 * 0.8 },
  { plan: 'PRO', monthly: 19.9, yearly: 19.9 * 12 * 0.8 },
  { plan: 'MAX', monthly: 49.9, yearly: 49.9 * 12 * 0.8 },
];

function priceOf(plan: Plan, period: BillingPeriod): number {
  const p = PLAN_PRICES.find((x) => x.plan === plan);
  if (!p) return 0;
  return period === 'monthly' ? p.monthly : p.yearly;
}

export interface PlanChangeInput {
  currentPlan: Plan;
  currentBillingPeriod: BillingPeriod;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  desiredPlan: Plan;
  desiredBillingPeriod: BillingPeriod;
  /** Fecha del cambio (default hoy) */
  changeDate?: Date;
}

export interface PlanChangePreview {
  /** Lo que se cobra HOY (puede ser 0 si es downgrade) */
  chargedTodayEur: number;
  /** Lo que se cobrará el próximo periodo */
  nextChargeEur: number;
  /** Fecha exacta del próximo cargo */
  nextChargeDate: string;
  /** Lo que se devuelve si hay downgrade pre-renovación */
  refundEur: number;
  /** Descripción humana paso a paso */
  humanSteps: string[];
  /** Para uso en email de confirmación opcional */
  emailSummary: string;
  /** Si el cambio es "downgrade" (a plan más barato) */
  isDowngrade: boolean;
  /** Si el cambio es "upgrade" (a plan más caro) */
  isUpgrade: boolean;
}

function planOrder(p: Plan): number {
  return ['FREE', 'ESSENTIAL', 'PRO', 'MAX'].indexOf(p);
}

function daysBetween(a: Date, b: Date): number {
  return Math.ceil((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

function addMonths(d: Date, n: number): Date {
  const result = new Date(d);
  result.setMonth(result.getMonth() + n);
  return result;
}

function addYears(d: Date, n: number): Date {
  const result = new Date(d);
  result.setFullYear(result.getFullYear() + n);
  return result;
}

export function previewPlanChange(input: PlanChangeInput): PlanChangePreview {
  const today = input.changeDate ?? new Date();
  const isUpgrade = planOrder(input.desiredPlan) > planOrder(input.currentPlan);
  const isDowngrade = planOrder(input.desiredPlan) < planOrder(input.currentPlan);

  const currentPrice = priceOf(input.currentPlan, input.currentBillingPeriod);
  const desiredPrice = priceOf(input.desiredPlan, input.desiredBillingPeriod);

  const totalDays = daysBetween(input.currentPeriodStart, input.currentPeriodEnd);
  const daysUsed = daysBetween(input.currentPeriodStart, today);
  const daysRemaining = totalDays - daysUsed;

  const unusedRefund = totalDays > 0 ? Math.max(0, (currentPrice * daysRemaining) / totalDays) : 0;

  let chargedTodayEur = 0;
  let nextChargeEur = 0;
  let refundEur = 0;
  let nextChargeDate: Date;

  if (isUpgrade) {
    // Cobramos prorrateo del nuevo plan por los días restantes
    const proratedNew = totalDays > 0 ? (desiredPrice * daysRemaining) / totalDays : 0;
    chargedTodayEur = Math.round((proratedNew - unusedRefund) * 100) / 100;
    nextChargeEur = desiredPrice;
    nextChargeDate = input.currentPeriodEnd;
  } else if (isDowngrade) {
    // No cobramos nada hoy, devolvemos prorrateo del actual NO usado al
    // finalizar el periodo, próximo cargo es el plan nuevo
    chargedTodayEur = 0;
    refundEur = 0; // política: no devolvemos en cash, prolongamos servicio
    nextChargeEur = desiredPrice;
    nextChargeDate = input.currentPeriodEnd;
  } else {
    // Solo cambio de periodicidad (mensual ↔ anual)
    if (input.desiredBillingPeriod === 'yearly') {
      // Pasa a anual: cobramos hoy el anual menos lo no usado del mensual
      chargedTodayEur = Math.round((desiredPrice - unusedRefund) * 100) / 100;
      nextChargeEur = desiredPrice;
      nextChargeDate = addYears(today, 1);
    } else {
      // Pasa a mensual: no cobramos hoy, próximo cargo al fin del anual
      chargedTodayEur = 0;
      nextChargeEur = desiredPrice;
      nextChargeDate = input.currentPeriodEnd;
    }
  }

  const humanSteps: string[] = [];
  if (isUpgrade) {
    humanSteps.push(
      `Hoy ${today.toISOString().slice(0, 10)}: cambias del plan ${input.currentPlan} al ${input.desiredPlan}.`,
    );
    humanSteps.push(
      `Cobro hoy: ${chargedTodayEur.toFixed(2)}€ (prorrateo del plan nuevo por los ${daysRemaining} días que quedan del periodo, menos lo que no usaste del actual).`,
    );
    humanSteps.push(
      `Próximo cargo: ${nextChargeEur.toFixed(2)}€ el ${nextChargeDate.toISOString().slice(0, 10)}.`,
    );
  } else if (isDowngrade) {
    humanSteps.push(`Hoy: cambias del plan ${input.currentPlan} al ${input.desiredPlan}.`);
    humanSteps.push(
      `No te cobramos nada hoy. Mantienes el ${input.currentPlan} hasta ${input.currentPeriodEnd.toISOString().slice(0, 10)}.`,
    );
    humanSteps.push(
      `A partir de esa fecha, cobro mensual de ${nextChargeEur.toFixed(2)}€ del plan ${input.desiredPlan}.`,
    );
  } else {
    humanSteps.push(
      `Cambio de facturación a ${input.desiredBillingPeriod}: cobro hoy ${chargedTodayEur.toFixed(2)}€.`,
    );
    humanSteps.push(
      `Próximo cargo: ${nextChargeEur.toFixed(2)}€ el ${nextChargeDate.toISOString().slice(0, 10)}.`,
    );
  }

  const emailSummary = `Cambio de plan ${input.currentPlan} → ${input.desiredPlan}. Cobro hoy: ${chargedTodayEur.toFixed(
    2,
  )}€. Próximo cargo: ${nextChargeEur.toFixed(2)}€ el ${nextChargeDate.toISOString().slice(0, 10)}.`;

  return {
    chargedTodayEur,
    nextChargeEur,
    nextChargeDate: nextChargeDate.toISOString().slice(0, 10),
    refundEur,
    humanSteps,
    emailSummary,
    isDowngrade,
    isUpgrade,
  };
}
