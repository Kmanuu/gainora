// ============================================================================
// subscriptionUpgradeFlow.ts — Cálculo de upgrade/downgrade prorrateado
// ============================================================================
// Cuando un usuario cambia de plan en mitad del ciclo de facturación,
// calculamos:
//   - Importe prorrateado del plan actual ya usado
//   - Crédito generado por el cambio
//   - Importe a cobrar inmediato (si upgrade) o credit nota (si downgrade)
//   - Fecha próximo cobro completo
// ============================================================================

export interface SubscriptionUpgradeInput {
  /** Plan actual €/mes. */
  currentPlanMonthlyPrice: number;
  /** Plan nuevo €/mes. */
  newPlanMonthlyPrice: number;
  /** YYYY-MM-DD inicio del ciclo actual. */
  currentCycleStart: string;
  /** YYYY-MM-DD fin del ciclo actual (próximo cobro). */
  currentCycleEnd: string;
  /** YYYY-MM-DD fecha del cambio. */
  changeDate: string;
}

export interface UpgradeFlowResult {
  /** UPGRADE / DOWNGRADE / SAME. */
  changeType: 'UPGRADE' | 'DOWNGRADE' | 'SAME';
  /** Días totales del ciclo actual. */
  cycleDays: number;
  /** Días ya consumidos (de start a changeDate). */
  daysUsed: number;
  /** Días restantes en el ciclo. */
  daysRemaining: number;
  /** Importe ya cobrado al cliente este ciclo (lo abonó al inicio). */
  alreadyPaid: number;
  /** Coste consumido a tarifa actual (proporcional). */
  consumedAtCurrentRate: number;
  /** Crédito generado (alreadyPaid - consumedAtCurrentRate). */
  creditAccumulated: number;
  /** Coste del plan nuevo prorrateado por días restantes. */
  newPlanProrate: number;
  /** A cobrar ahora (positivo) o crédito a aplicar (negativo). */
  immediateCharge: number;
  /** Próximo cobro será al precio completo del nuevo plan. */
  nextFullChargeDate: string;
  nextFullChargeAmount: number;
  humanMessage: string;
}

function daysBetween(a: string, b: string): number {
  return Math.max(
    0,
    Math.round(
      (new Date(b + 'T00:00:00Z').getTime() - new Date(a + 'T00:00:00Z').getTime()) / 86_400_000,
    ),
  );
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function calculateUpgradeFlow(input: SubscriptionUpgradeInput): UpgradeFlowResult {
  const cycleDays = daysBetween(input.currentCycleStart, input.currentCycleEnd);
  const daysUsed = daysBetween(input.currentCycleStart, input.changeDate);
  const daysRemaining = Math.max(0, cycleDays - daysUsed);

  const alreadyPaid = round2(input.currentPlanMonthlyPrice);
  const consumedAtCurrentRate =
    cycleDays > 0 ? round2(input.currentPlanMonthlyPrice * (daysUsed / cycleDays)) : 0;
  const creditAccumulated = round2(alreadyPaid - consumedAtCurrentRate);

  const newPlanProrate =
    cycleDays > 0 ? round2(input.newPlanMonthlyPrice * (daysRemaining / cycleDays)) : 0;
  const immediateCharge = round2(newPlanProrate - creditAccumulated);

  let changeType: UpgradeFlowResult['changeType'];
  if (input.newPlanMonthlyPrice > input.currentPlanMonthlyPrice) changeType = 'UPGRADE';
  else if (input.newPlanMonthlyPrice < input.currentPlanMonthlyPrice) changeType = 'DOWNGRADE';
  else changeType = 'SAME';

  let humanMessage: string;
  if (changeType === 'SAME') {
    humanMessage = 'El plan es el mismo precio. No hay cargo ni crédito.';
  } else if (immediateCharge > 0) {
    humanMessage = `Cargo inmediato: ${immediateCharge.toFixed(2)} € (prorrateo nuevo plan menos crédito acumulado).`;
  } else if (immediateCharge < 0) {
    humanMessage = `Tu crédito cubre el cambio. Recibes ${Math.abs(immediateCharge).toFixed(2)} € como saldo para la próxima factura.`;
  } else {
    humanMessage = 'El cambio queda al equilibrio justo. Sin cargo.';
  }

  return {
    changeType,
    cycleDays,
    daysUsed,
    daysRemaining,
    alreadyPaid,
    consumedAtCurrentRate,
    creditAccumulated,
    newPlanProrate,
    immediateCharge,
    nextFullChargeDate: input.currentCycleEnd,
    nextFullChargeAmount: round2(input.newPlanMonthlyPrice),
    humanMessage,
  };
}
