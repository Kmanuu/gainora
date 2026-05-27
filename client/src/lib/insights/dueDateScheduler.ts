// ============================================================================
// dueDateScheduler.ts — Sugiere mejor fecha para emitir una factura
// ============================================================================
// Optimiza el cashflow: ¿conviene emitir hoy o esperar al 1 del mes que viene?
// Considera:
//   - El cliente paga a 30/60/90 días (payment_terms_days)
//   - Día de pago habitual del cliente (1, 5, 10, etc. del mes siguiente)
//   - Saldo bancario actual (si baja, mejor emitir antes)
//   - Hoy es viernes/finde → mejor emitir lunes (más probabilidad cobro)
//   - Evitar emitir el último día del trimestre fiscal (aumenta IVA del Q)
// ============================================================================

export interface DueDateInput {
  /** YYYY-MM-DD fecha actual. */
  today: string;
  /** Días que el cliente típicamente tarda en pagar después de emisión. */
  paymentTermsDays: number;
  /** Día del mes en que el cliente paga (1-31). Default = días tras emisión. */
  clientPaymentDayOfMonth?: number;
  /** Saldo bancario proyectado actual. */
  currentBalance: number;
  /** Saldo mínimo que el usuario quiere mantener. */
  minimumBalance: number;
  /** Importe a cobrar. */
  invoiceAmount: number;
  /** Días candidatos a considerar (window) — default 14 días desde hoy. */
  windowDays?: number;
}

export interface DueDateRecommendation {
  /** Fecha óptima de emisión. */
  bestIssueDate: string;
  /** Fecha estimada de cobro. */
  estimatedPaymentDate: string;
  /** Razón por la que se eligió. */
  reason: string;
  /** Comparativa de las top 3 fechas candidatas. */
  alternatives: Array<{
    issueDate: string;
    paymentDate: string;
    score: number;
    pros: string[];
    cons: string[];
  }>;
}

// ---- helpers --------------------------------------------------------------

function isoToUtc(iso: string): number {
  return new Date(iso + 'T00:00:00Z').getTime();
}

function addDays(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function dayOfWeek(iso: string): number {
  return new Date(iso + 'T00:00:00Z').getUTCDay(); // 0=Dom, 6=Sáb
}

function isWeekend(iso: string): boolean {
  const d = dayOfWeek(iso);
  return d === 0 || d === 6;
}

function isEndOfQuarter(iso: string): boolean {
  const month = parseInt(iso.slice(5, 7), 10);
  const day = parseInt(iso.slice(8, 10), 10);
  return [3, 6, 9, 12].includes(month) && day >= 25;
}

/** Calcula la fecha de cobro estimada. */
function estimatePaymentDate(
  issueDate: string,
  paymentTermsDays: number,
  clientPaymentDayOfMonth?: number,
): string {
  const naive = addDays(issueDate, paymentTermsDays);
  if (clientPaymentDayOfMonth === undefined) return naive;

  // Pasar al día N del mes que cae en naive
  const naiveDate = new Date(naive + 'T00:00:00Z');
  const year = naiveDate.getUTCFullYear();
  const month = naiveDate.getUTCMonth();
  const lastDayOfMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const targetDay = Math.min(clientPaymentDayOfMonth, lastDayOfMonth);

  let target = new Date(Date.UTC(year, month, targetDay));
  // Si el día de pago ya pasó dentro del mes, ir al siguiente mes
  if (target < naiveDate) {
    target = new Date(Date.UTC(year, month + 1, Math.min(clientPaymentDayOfMonth, 31)));
  }
  return target.toISOString().slice(0, 10);
}

// ---- API ------------------------------------------------------------------

export function recommendIssueDate(input: DueDateInput): DueDateRecommendation {
  const window = input.windowDays ?? 14;
  const candidates: DueDateRecommendation['alternatives'] = [];

  for (let offset = 0; offset <= window; offset++) {
    const issueDate = addDays(input.today, offset);
    const paymentDate = estimatePaymentDate(
      issueDate,
      input.paymentTermsDays,
      input.clientPaymentDayOfMonth,
    );

    const pros: string[] = [];
    const cons: string[] = [];
    let score = 100;

    // Penalizar fin de semana
    if (isWeekend(issueDate)) {
      score -= 10;
      cons.push('Cae en fin de semana — menos probabilidad de cobro rápido.');
    }

    // Penalizar fin de trimestre (más IVA a pagar)
    if (isEndOfQuarter(issueDate)) {
      score -= 8;
      cons.push('Cerca del fin de trimestre — aumenta IVA a pagar en el 303.');
    } else if (offset === 0) {
      pros.push('Hoy.');
    }

    // Bonus si el cobro llega antes que el saldo crítico
    const daysToPayment = Math.round((isoToUtc(paymentDate) - isoToUtc(input.today)) / 86_400_000);
    const needsCashSoon = input.currentBalance - input.minimumBalance < input.invoiceAmount;
    if (needsCashSoon) {
      const speedBonus = Math.max(0, 30 - daysToPayment);
      score += speedBonus;
      pros.push('Tu saldo está cerca del mínimo — cobrar pronto es prioridad.');
    }

    // Bonus si emitimos a principios de mes (más predecible)
    const dayNum = parseInt(issueDate.slice(8, 10), 10);
    if (dayNum <= 5) {
      score += 3;
      pros.push('Primeros días del mes — los clientes pagan más puntualmente.');
    }

    // Bonus lunes
    if (dayOfWeek(issueDate) === 1) {
      score += 5;
      pros.push('Lunes — máxima atención del destinatario.');
    }

    candidates.push({ issueDate, paymentDate, score, pros, cons });
  }

  candidates.sort((a, b) => b.score - a.score);
  const top = candidates.slice(0, 3);
  const best = candidates[0]!;

  return {
    bestIssueDate: best.issueDate,
    estimatedPaymentDate: best.paymentDate,
    reason:
      best.pros.length > 0
        ? best.pros.join(' ')
        : 'Mejor combinación de día hábil + cobro temprano.',
    alternatives: top,
  };
}
