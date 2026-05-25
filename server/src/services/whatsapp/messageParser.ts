// ============================================================================
// messageParser.ts — Parser conversacional WhatsApp castellano
// ============================================================================
// PLAN_UNICIDAD Ola U3.1 — el autónomo escribe "crea factura a Pedro 1500"
// por WhatsApp. Esta función pura extrae intent + entidades + devuelve un
// mensaje de confirmación visual ANTES de ejecutar.
//
// Es más conversacional que commandPalette: incluye saludos, gracias,
// dudas, preguntas.
// ============================================================================

export type WhatsAppIntent =
  | 'greeting'
  | 'thanks'
  | 'help'
  | 'create-invoice'
  | 'create-expense'
  | 'mark-paid'
  | 'query-balance'
  | 'query-tax'
  | 'query-pending-invoices'
  | 'unsubscribe'
  | 'unknown';

export interface ParsedWhatsAppMessage {
  intent: WhatsAppIntent;
  entities: {
    clientName?: string;
    amount?: number;
    concept?: string;
    period?: 'today' | 'this-week' | 'this-month' | 'this-quarter' | 'this-year';
  };
  confidence: number;
  /** Mensaje de confirmación generado para enviar al usuario */
  confirmationMessage: string;
  /** Si requiere confirmación explícita antes de ejecutar */
  requiresConfirmation: boolean;
}

const GREETING_REGEX = /^(hola|buenas|buenos|hey|qué\s+tal|holi)\b/i;
const THANKS_REGEX = /\b(gracias|mil\s+gracias|genial|perfect|👍|🙏)\b/i;
const HELP_REGEX = /^(ayuda|help|qué\s+puedes|comandos)\b/i;
const UNSUBSCRIBE_REGEX = /^(stop|baja|no\s+más|cancelar\s+whatsapp)\b/i;

function extractAmount(text: string): number | undefined {
  const m = text.match(/(\d+(?:[.,]\d+)?)\s*(?:€|euros?)?/);
  if (!m) return undefined;
  return parseFloat(m[1]!.replace(',', '.'));
}

function extractClient(text: string): string | undefined {
  // "a Pedro", "para Manuel", "factura a Cliente SL"
  const patterns = [
    /(?:a|para|al cliente)\s+([A-Z][\wáéíóúÁÉÍÓÚ]+(?:\s+[A-Z][\wáéíóúÁÉÍÓÚ]+)*)/,
    /(?:cliente|client)\s+([A-Z][\wáéíóúÁÉÍÓÚ]+)/i,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return m[1]!.trim();
  }
  return undefined;
}

function extractConcept(text: string): string | undefined {
  const m = text.match(/(?:por|de concepto|por concepto|de)\s+(.+?)(?:\s+\d|$)/i);
  if (m) return m[1]!.trim();
  return undefined;
}

function extractPeriod(text: string): ParsedWhatsAppMessage['entities']['period'] {
  const lower = text.toLowerCase();
  // Orden importante: trimestre primero (contiene "mes"), luego mes, semana, año, hoy
  if (/\btrimestre\b/.test(lower)) return 'this-quarter';
  if (/\baño\b|\bano\b/.test(lower)) return 'this-year';
  if (/\bsemana\b/.test(lower)) return 'this-week';
  if (/\bmes\b/.test(lower)) return 'this-month';
  if (/\bhoy\b/.test(lower)) return 'today';
  return undefined;
}

function detectIntent(text: string): WhatsAppIntent {
  const lower = text.toLowerCase().trim();

  if (UNSUBSCRIBE_REGEX.test(lower)) return 'unsubscribe';
  if (HELP_REGEX.test(lower)) return 'help';
  if (GREETING_REGEX.test(lower)) return 'greeting';
  if (THANKS_REGEX.test(lower) && lower.length < 30) return 'thanks';

  if (
    /(crea|crear|nueva|nuevo|emitir|emite|hacer|haz|haga|envía|env[íi]ame)\s+(?:una\s+)?factura/i.test(
      text,
    )
  )
    return 'create-invoice';
  if (/(registrar|nuevo|crear|crea|anota|anotar|añade|añadir|apunta)\s+(?:un\s+)?gasto/i.test(text))
    return 'create-expense';
  if (/(marcar|marca|cobré|cobrado|pag(é|ado))\s+/.test(lower)) return 'mark-paid';
  if (/(cuánto|cuanto)\s+(tengo|me\s+queda|hay)/i.test(text)) return 'query-balance';
  if (/(303|130|trimestre|iva|irpf|hacienda)/i.test(text)) return 'query-tax';
  if (/(pendientes|sin\s+cobrar|por\s+cobrar|deben)/i.test(text)) return 'query-pending-invoices';

  return 'unknown';
}

function buildConfirmation(
  intent: WhatsAppIntent,
  entities: ParsedWhatsAppMessage['entities'],
): string {
  switch (intent) {
    case 'greeting':
      return '¡Hola! Soy Gainora por WhatsApp. Puedes pedirme "crear factura a Pedro 500€", "qué pagué este mes", o "cuánto pago en el 303 este trimestre". También puedes escribir "ayuda" para ver más opciones.';
    case 'thanks':
      return 'De nada 🙏 Aquí estoy si me necesitas.';
    case 'help':
      return 'Comandos que entiendo:\n• "crea factura a [cliente] [importe]"\n• "anota gasto de [proveedor] [importe]"\n• "marca como cobrada la factura X"\n• "cuánto tengo pendiente"\n• "cuánto pago el 303"\n• "facturas sin cobrar"\n\nEnvía "stop" para dejar de recibir mensajes.';
    case 'create-invoice':
      if (!entities.clientName || !entities.amount) {
        return `Para crear una factura necesito el cliente y el importe. Ejemplo: "crea factura a Pedro García 1500€${entities.concept ? '"' : ' por consultoría"'}.`;
      }
      return `Voy a crear una factura para *${entities.clientName}* por *${entities.amount}€*${entities.concept ? ` (${entities.concept})` : ''}. ¿Confirmas? (responde SÍ o NO)`;
    case 'create-expense':
      if (!entities.amount) {
        return 'Para registrar un gasto necesito al menos el importe. Ejemplo: "anota gasto de Movistar 50€".';
      }
      return `Voy a registrar un gasto${entities.clientName ? ` de *${entities.clientName}*` : ''} por *${entities.amount}€*. ¿Confirmas?`;
    case 'mark-paid':
      return 'Indícame qué factura cobraste. Ejemplo: "marca como cobrada la A-2026-0042".';
    case 'query-balance':
      return `Calculando tu saldo${entities.period ? ` de ${entities.period}` : ''}... un momento.`;
    case 'query-tax':
      return `Calculando tu trimestre${entities.period ? ` (${entities.period})` : ''}... un momento.`;
    case 'query-pending-invoices':
      return 'Buscando tus facturas pendientes de cobro... un momento.';
    case 'unsubscribe':
      return 'Entendido. Dejo de enviarte mensajes por WhatsApp. Puedes seguir usando Gainora normal en la app. Vuelves cuando quieras escribiendo "hola".';
    case 'unknown':
      return 'No entendí lo que me pides. ¿Puedes reformularlo? Escribe "ayuda" para ver lo que sé hacer.';
  }
}

function requiresConfirm(intent: WhatsAppIntent): boolean {
  return intent === 'create-invoice' || intent === 'create-expense' || intent === 'mark-paid';
}

export function parseWhatsAppMessage(text: string): ParsedWhatsAppMessage {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return {
      intent: 'unknown',
      entities: {},
      confidence: 0,
      confirmationMessage: 'No entendí — ¿puedes escribir algo más concreto?',
      requiresConfirmation: false,
    };
  }

  const intent = detectIntent(trimmed);
  const entities: ParsedWhatsAppMessage['entities'] = {};

  const clientName = extractClient(trimmed);
  const amount = extractAmount(trimmed);
  const concept = extractConcept(trimmed);
  const period = extractPeriod(trimmed);
  if (clientName) entities.clientName = clientName;
  if (amount !== undefined) entities.amount = amount;
  if (concept) entities.concept = concept;
  if (period) entities.period = period;

  let confidence = 0;
  if (intent !== 'unknown') confidence += 40;
  if (entities.clientName) confidence += 20;
  if (entities.amount !== undefined) confidence += 20;
  if (entities.period) confidence += 10;
  confidence = Math.min(100, confidence);

  return {
    intent,
    entities,
    confidence,
    confirmationMessage: buildConfirmation(intent, entities),
    requiresConfirmation: requiresConfirm(intent),
  };
}

/**
 * Detecta si el usuario respondió SÍ/NO a una confirmación pendiente.
 */
export function parseYesNoResponse(text: string): 'yes' | 'no' | 'unknown' {
  const lower = text.trim().toLowerCase();
  if (/^(s[íi]|si|confirm|ok|vale|adelante|👍|✅)(\s|$|!|\.)/.test(lower + ' ')) return 'yes';
  if (/^(no|cancela|stop|❌|🙅)(\s|$|!|\.)/.test(lower + ' ')) return 'no';
  return 'unknown';
}
