// ============================================================================
// outboundTemplates.ts — Mensajes salientes WhatsApp humanos
// ============================================================================
// PLAN_UNICIDAD Ola U3.4 — cuando algo importante pasa, Gainora avisa al
// usuario por WhatsApp en lenguaje humano y conciso.
//
// Reglas de tono:
// - Mensaje corto (≤2 párrafos).
// - Empieza saludando si es la primera del día.
// - Usa emojis con moderación (1-2 max).
// - Para acciones requeridas, dar paso siguiente concreto.
// ============================================================================

export interface InvoicePaidNotification {
  kind: 'invoice-paid';
  invoiceLabel: string;
  clientName: string;
  amount: number;
}

export interface PreVencimientoNotification {
  kind: 'pre-vencimiento';
  invoiceLabel: string;
  clientName: string;
  daysRemaining: number;
  amount: number;
}

export interface TaxDeadlineNotification {
  kind: 'tax-deadline';
  modelo: string;
  daysRemaining: number;
  amountToPay: number;
}

export interface FiscalInsightNotification {
  kind: 'fiscal-insight';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  body: string;
  suggestedAction?: string;
}

export interface VerifactuRejectedNotification {
  kind: 'verifactu-rejected';
  invoiceLabel: string;
  reason: string;
}

export type OutboundNotification =
  | InvoicePaidNotification
  | PreVencimientoNotification
  | TaxDeadlineNotification
  | FiscalInsightNotification
  | VerifactuRejectedNotification;

export interface OutboundMessage {
  /** Texto a enviar */
  text: string;
  /** Prioridad: alta = "🚨", normal sin prefix */
  priority: 'normal' | 'high';
}

function fmt(amount: number): string {
  return `${amount.toFixed(2)}€`;
}

export function buildOutboundMessage(n: OutboundNotification): OutboundMessage {
  switch (n.kind) {
    case 'invoice-paid':
      return {
        text: `✅ ${n.clientName} ha pagado la factura ${n.invoiceLabel} (${fmt(
          n.amount,
        )}). Marcada como cobrada en Gainora.`,
        priority: 'normal',
      };

    case 'pre-vencimiento':
      if (n.daysRemaining === 0) {
        return {
          text: `📅 Hoy vence la factura ${n.invoiceLabel} de ${n.clientName} (${fmt(
            n.amount,
          )}). ¿Quieres que le envíe un recordatorio amable?`,
          priority: 'high',
        };
      }
      if (n.daysRemaining < 0) {
        return {
          text: `🚨 ${n.clientName} lleva ${Math.abs(n.daysRemaining)} días sin pagar la factura ${n.invoiceLabel} (${fmt(n.amount)}). ¿Mando recordatorio formal?`,
          priority: 'high',
        };
      }
      return {
        text: `Recordatorio: la factura ${n.invoiceLabel} de ${n.clientName} (${fmt(
          n.amount,
        )}) vence en ${n.daysRemaining} días.`,
        priority: 'normal',
      };

    case 'tax-deadline':
      if (n.daysRemaining <= 0) {
        return {
          text: `🚨 ¡PLAZO VENCIDO! El modelo ${n.modelo} debió presentarse hace ${Math.abs(
            n.daysRemaining,
          )} días. Importe estimado: ${fmt(n.amountToPay)}. Presenta cuanto antes para minimizar recargo AEAT.`,
          priority: 'high',
        };
      }
      if (n.daysRemaining <= 3) {
        return {
          text: `⏰ Modelo ${n.modelo} cierra en ${n.daysRemaining} días. Importe estimado: ${fmt(
            n.amountToPay,
          )}. Tienes los números preparados en Gainora.`,
          priority: 'high',
        };
      }
      return {
        text: `Recordatorio: el modelo ${n.modelo} cierra en ${n.daysRemaining} días. Importe estimado: ${fmt(
          n.amountToPay,
        )}.`,
        priority: 'normal',
      };

    case 'fiscal-insight': {
      const emoji = n.severity === 'critical' ? '🚨' : n.severity === 'warning' ? '⚠️' : 'ℹ️';
      const action = n.suggestedAction ? `\n\n👉 ${n.suggestedAction}` : '';
      return {
        text: `${emoji} ${n.title}\n\n${n.body}${action}`,
        priority: n.severity === 'critical' ? 'high' : 'normal',
      };
    }

    case 'verifactu-rejected':
      return {
        text: `⚠️ La AEAT ha rechazado la factura ${n.invoiceLabel}.\n\nMotivo: ${n.reason}\n\nNo se ha perdido — está en Gainora. Necesita un retoque y la reenviamos.`,
        priority: 'high',
      };
  }
}

/**
 * Helper: ¿debería enviarse este mensaje ahora? (NO molestar fuera de
 * horario, salvo critical).
 */
export function shouldSendNow(message: OutboundMessage, now: Date = new Date()): boolean {
  if (message.priority === 'high') return true;
  // Hora local Madrid — entre 9 y 21 envío; resto, retraso
  const hour = now.getHours();
  return hour >= 9 && hour < 21;
}
