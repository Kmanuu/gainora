// ============================================================================
// transportErrorAlert.ts — Alerta automática Verifactu en TRANSPORT_ERROR
// ============================================================================
// PLAN_UNICIDAD Ola U4.4 — si una factura queda en TRANSPORT_ERROR >24h
// sin que la AEAT acuse recibo, el usuario debe enterarse. Función pura
// que decide si toca enviar email + reintentar.
//
// Reglas:
// - Solo se notifica una vez cada 48h por factura (dedupe por dedupKey).
// - Después de 5 reintentos automáticos, escalamos a email al usuario.
// - Después de 10 reintentos, marcamos URGENT y mostramos en dashboard.
// ============================================================================

export type VerifactuStatus =
  | 'PENDING'
  | 'SENDING'
  | 'VALIDATED'
  | 'PARTIAL'
  | 'REJECTED'
  | 'TRANSPORT_ERROR';

export interface VerifactuSubmissionState {
  invoiceId: string;
  invoiceLabel: string;
  status: VerifactuStatus;
  attempts: number;
  lastAttemptAt: Date | null;
  /** Última fecha en que se notificó al usuario por email (null si nunca) */
  lastUserNotificationAt: Date | null;
  createdAt: Date;
}

export type AlertAction =
  | { kind: 'no-op' }
  | { kind: 'retry-silently' }
  | {
      kind: 'notify-user';
      severity: 'warning' | 'critical';
      emailSubject: string;
      emailBody: string;
    };

export interface DecideInput {
  submission: VerifactuSubmissionState;
  now?: Date;
}

const HOURS = 60 * 60 * 1000;

/**
 * Decide qué acción tomar dado el estado actual de una submission.
 */
export function decideAction(input: DecideInput): AlertAction {
  const now = input.now ?? new Date();
  const s = input.submission;

  // Si está validado o rechazado por AEAT, no hay nada que hacer aquí
  if (s.status !== 'TRANSPORT_ERROR') return { kind: 'no-op' };

  const ageHours = (now.getTime() - s.createdAt.getTime()) / HOURS;

  // <24h: reintentar en silencio
  if (ageHours < 24) {
    return { kind: 'retry-silently' };
  }

  // Si ya notifiqué en las últimas 48h, no spamear
  if (
    s.lastUserNotificationAt &&
    (now.getTime() - s.lastUserNotificationAt.getTime()) / HOURS < 48
  ) {
    return { kind: 'retry-silently' };
  }

  // Decidir severity según tiempo y reintentos
  const severity: 'warning' | 'critical' =
    s.attempts >= 10 || ageHours > 72 ? 'critical' : 'warning';

  const subject =
    severity === 'critical'
      ? `Acción urgente — factura ${s.invoiceLabel} sin llegar a Hacienda`
      : `Tu factura ${s.invoiceLabel} sigue intentando llegar a Hacienda`;

  const body =
    severity === 'critical'
      ? `Llevamos ${Math.floor(
          ageHours,
        )} horas reintentando enviar tu factura ${s.invoiceLabel} al sistema Verifactu de la AEAT. Hemos hecho ${s.attempts} intentos. La factura no se ha perdido — está en Gainora, pero todavía no consta en Hacienda. Esto puede deberse a una caída prolongada de la sede AEAT o a un problema con tu certificado FNMT. Revísalo o contacta con nosotros.`
      : `Estamos teniendo problemas para enviar tu factura ${s.invoiceLabel} a Hacienda desde hace ${Math.floor(
          ageHours,
        )} horas. No es alarma — la sede AEAT a veces se cae. Seguimos reintentando. Si en 24h más no se resuelve, te avisaremos de nuevo.`;

  return { kind: 'notify-user', severity, emailSubject: subject, emailBody: body };
}

/**
 * Helper: ¿cuántas submissions en TRANSPORT_ERROR llevan >24h y todavía
 * no se notificó al usuario? Útil para el dashboard del tenant.
 */
export function countUnnotifiedFailures(
  submissions: VerifactuSubmissionState[],
  now: Date = new Date(),
): number {
  return submissions.filter((s) => {
    if (s.status !== 'TRANSPORT_ERROR') return false;
    const ageHours = (now.getTime() - s.createdAt.getTime()) / HOURS;
    if (ageHours < 24) return false;
    if (
      s.lastUserNotificationAt &&
      (now.getTime() - s.lastUserNotificationAt.getTime()) / HOURS < 48
    ) {
      return false;
    }
    return true;
  }).length;
}
