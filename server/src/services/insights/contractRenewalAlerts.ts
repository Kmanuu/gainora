// ============================================================================
// contractRenewalAlerts.ts — Alertas de renovación de contratos
// ============================================================================
// Para no perder ingresos: avisa con tiempo de los contratos que están a
// punto de finalizar, agrupados por urgencia.
// ============================================================================

export interface Contract {
  id: string;
  clientId: string;
  clientName: string;
  /** YYYY-MM-DD */
  startDate: string;
  /** YYYY-MM-DD fecha de finalización. */
  endDate: string;
  /** Importe mensual recurrente. */
  monthlyAmount: number;
  /** ¿Renueva automáticamente? */
  autoRenew: boolean;
  /** Días de pre-aviso de cancelación según contrato. */
  noticeDays: number;
}

export type AlertUrgency = 'CRITICAL' | 'URGENT' | 'NORMAL' | 'INFO';

export interface RenewalAlert {
  contractId: string;
  clientName: string;
  endDate: string;
  daysToEnd: number;
  /** Cuándo es la última oportunidad de hablar (endDate - noticeDays). */
  lastChanceDate: string;
  daysToLastChance: number;
  monthlyAmount: number;
  /** ARR en riesgo si no renueva. */
  arrAtRisk: number;
  urgency: AlertUrgency;
  autoRenew: boolean;
  suggestion: string;
}

function daysBetween(a: string, b: string): number {
  return Math.round(
    (new Date(b + 'T00:00:00Z').getTime() - new Date(a + 'T00:00:00Z').getTime()) / 86_400_000,
  );
}

function addDays(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function pickUrgency(daysToLastChance: number, autoRenew: boolean): AlertUrgency {
  if (daysToLastChance < 0) return 'CRITICAL';
  if (daysToLastChance <= 7) return 'URGENT';
  if (daysToLastChance <= 30) return autoRenew ? 'INFO' : 'NORMAL';
  return 'INFO';
}

export interface ContractRenewalInput {
  contracts: Contract[];
  today: string;
  /** Horizonte máximo en días — sólo alertas para contratos que terminan en X días. Default 90. */
  horizonDays?: number;
}

export interface ContractRenewalResult {
  alerts: RenewalAlert[];
  totalArrAtRisk: number;
  /** Resumido por urgencia. */
  byUrgency: Record<AlertUrgency, number>;
}

export function generateRenewalAlerts(input: ContractRenewalInput): ContractRenewalResult {
  const horizon = input.horizonDays ?? 90;
  const alerts: RenewalAlert[] = [];

  for (const c of input.contracts) {
    const daysToEnd = daysBetween(input.today, c.endDate);
    if (daysToEnd > horizon) continue;
    if (daysToEnd < -30) continue; // ya expirados hace mucho

    const lastChanceDate = addDays(c.endDate, -c.noticeDays);
    const daysToLastChance = daysBetween(input.today, lastChanceDate);
    const urgency = pickUrgency(daysToLastChance, c.autoRenew);

    let suggestion: string;
    if (urgency === 'CRITICAL') {
      suggestion = c.autoRenew
        ? 'Renovado automáticamente. Confirma con cliente y emite siguiente factura.'
        : `¡Pasada la fecha de pre-aviso! Llama HOY al cliente — riesgo de perderlo.`;
    } else if (urgency === 'URGENT') {
      suggestion = `Quedan ${daysToLastChance} días para el pre-aviso. Contacta cliente esta semana.`;
    } else if (urgency === 'NORMAL') {
      suggestion = `Programa una llamada en las próximas 2-3 semanas para renovar.`;
    } else {
      suggestion = c.autoRenew
        ? `Renovación automática programada para ${c.endDate}. Sin acción requerida.`
        : `${daysToEnd} días para fin de contrato. Hay margen.`;
    }

    alerts.push({
      contractId: c.id,
      clientName: c.clientName,
      endDate: c.endDate,
      daysToEnd,
      lastChanceDate,
      daysToLastChance,
      monthlyAmount: c.monthlyAmount,
      arrAtRisk: c.monthlyAmount * 12,
      urgency,
      autoRenew: c.autoRenew,
      suggestion,
    });
  }

  alerts.sort((a, b) => {
    const order: Record<AlertUrgency, number> = { CRITICAL: 0, URGENT: 1, NORMAL: 2, INFO: 3 };
    if (order[a.urgency] !== order[b.urgency]) return order[a.urgency] - order[b.urgency];
    return a.daysToEnd - b.daysToEnd;
  });

  const byUrgency: Record<AlertUrgency, number> = { CRITICAL: 0, URGENT: 0, NORMAL: 0, INFO: 0 };
  for (const a of alerts) byUrgency[a.urgency]++;

  const totalArrAtRisk = alerts
    .filter((a) => a.urgency === 'CRITICAL' || a.urgency === 'URGENT')
    .reduce((acc, a) => acc + a.arrAtRisk, 0);

  return { alerts, totalArrAtRisk: Math.round(totalArrAtRisk * 100) / 100, byUrgency };
}
