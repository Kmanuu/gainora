// ============================================================================
// reminderTones.ts — Recordatorios al cliente con tono personalizable
// ============================================================================
// PLAN_UNICIDAD Ola U7.3 — Adriana exige poder ELEGIR el tono. Para algunos
// clientes le va el "amigable", para los grandes "formal", para los morosos
// "firme". El sistema produce el mismo mensaje base con 3 voces distintas.
// ============================================================================

export type ReminderTone = 'friendly' | 'formal' | 'firm';

export interface ReminderInput {
  clientFirstName: string;
  emisorFirstName: string;
  invoiceLabel: string;
  amount: number;
  /** Días desde el vencimiento (negativo = aún no vence, positivo = ya pasó) */
  daysSinceDue: number;
  /** Tono elegido por el autónomo */
  tone: ReminderTone;
  /** Opcional: enlace al portal cliente */
  portalUrl?: string;
}

export interface ReminderEmail {
  subject: string;
  body: string;
}

function fmt(amount: number): string {
  return amount.toFixed(2);
}

function preDeadline(input: ReminderInput): ReminderEmail {
  const days = Math.abs(input.daysSinceDue);
  switch (input.tone) {
    case 'friendly':
      return {
        subject: `Recordatorio amistoso: factura ${input.invoiceLabel} vence en ${days} días`,
        body: `Hola ${input.clientFirstName},\n\nSoy ${input.emisorFirstName}. Un recordatorio rápido: la factura ${input.invoiceLabel} (${fmt(input.amount)}€) vence en ${days} días. Si ya la pagaste, ¡gracias y olvida este mensaje! Si no, aquí tienes el resumen.\n\n${input.portalUrl ? `Ver factura: ${input.portalUrl}\n\n` : ''}Un saludo,\n${input.emisorFirstName}`,
      };
    case 'formal':
      return {
        subject: `Recordatorio de vencimiento: factura ${input.invoiceLabel}`,
        body: `Estimado/a ${input.clientFirstName},\n\nLe escribo para recordarle que la factura ${input.invoiceLabel} por importe de ${fmt(input.amount)}€ vence el día indicado en la misma. Queda un plazo de ${days} días para el vencimiento.\n\n${input.portalUrl ? `Puede consultar la factura en: ${input.portalUrl}\n\n` : ''}Quedo a su disposición para cualquier aclaración.\n\nAtentamente,\n${input.emisorFirstName}`,
      };
    case 'firm':
      return {
        subject: `Factura ${input.invoiceLabel} — vence en ${days} días`,
        body: `${input.clientFirstName},\n\nLa factura ${input.invoiceLabel} (${fmt(input.amount)}€) vence en ${days} días.\n\n${input.portalUrl ? `${input.portalUrl}\n\n` : ''}${input.emisorFirstName}`,
      };
  }
}

function overdue(input: ReminderInput): ReminderEmail {
  const days = input.daysSinceDue;
  switch (input.tone) {
    case 'friendly':
      return {
        subject: `Pequeño recordatorio sobre la factura ${input.invoiceLabel} (${days} días de retraso)`,
        body: `Hola ${input.clientFirstName},\n\nSoy ${input.emisorFirstName}. Quizás se te pasó: la factura ${input.invoiceLabel} (${fmt(input.amount)}€) venció hace ${days} días. No pasa nada — si la has pagado, ignora este mensaje. Si necesitas hablar de plazos, respóndeme directamente.\n\n${input.portalUrl ? `Ver factura: ${input.portalUrl}\n\n` : ''}Un saludo,\n${input.emisorFirstName}`,
      };
    case 'formal':
      return {
        subject: `Factura ${input.invoiceLabel} pendiente de pago (vencida hace ${days} días)`,
        body: `Estimado/a ${input.clientFirstName},\n\nLe escribo para informarle que la factura ${input.invoiceLabel} por importe de ${fmt(input.amount)}€ figura como pendiente en nuestros registros. La fecha de vencimiento fue hace ${days} días.\n\nLe ruego, si ya ha procedido al pago, hacérmelo saber para actualizar nuestra contabilidad. En caso contrario, agradeceríamos su pronta regularización.\n\n${input.portalUrl ? `Detalle de la factura: ${input.portalUrl}\n\n` : ''}Atentamente,\n${input.emisorFirstName}`,
      };
    case 'firm':
      return {
        subject: `Pago vencido — factura ${input.invoiceLabel} (${days} días de retraso)`,
        body: `${input.clientFirstName},\n\nLa factura ${input.invoiceLabel} por ${fmt(input.amount)}€ lleva ${days} días vencida.\n\nNecesito que se regularice esta semana o tendré que valorar otras vías (factor / reclamación monitoria).\n\n${input.portalUrl ? `Factura: ${input.portalUrl}\n\n` : ''}${input.emisorFirstName}`,
      };
  }
}

export function buildReminder(input: ReminderInput): ReminderEmail {
  if (input.daysSinceDue >= 0) {
    return overdue(input);
  }
  return preDeadline(input);
}

/**
 * Sugerencia automática de tono según historial del cliente.
 */
export interface ToneSuggestionInput {
  averageDaysToPay: number;
  hasOverdueHistory: boolean;
  relationshipMonths: number;
}

export function suggestTone(input: ToneSuggestionInput): ReminderTone {
  // Cliente fiable de larga relación → amistoso
  if (!input.hasOverdueHistory && input.relationshipMonths > 12) return 'friendly';
  // Cliente formal corporativo → formal
  if (input.relationshipMonths > 6 && input.averageDaysToPay < 45) return 'formal';
  // Cliente moroso → firme
  if (input.hasOverdueHistory && input.averageDaysToPay > 60) return 'firm';
  // Default
  return 'formal';
}
