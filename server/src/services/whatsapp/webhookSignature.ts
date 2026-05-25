// ============================================================================
// webhookSignature.ts — Verificación de firma WhatsApp Business Cloud webhooks
// ============================================================================
// PLAN_UNICIDAD Ola U3.2 — WhatsApp Business Cloud envía webhooks firmados
// con HMAC-SHA256. Cualquier persona que conozca la URL podría enviar POSTs
// falsos si no validamos la firma. Esta función es crítica para seguridad.
// ============================================================================

import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Verifica que un webhook viene REALMENTE de Meta/WhatsApp.
 *
 * Meta firma el body raw con HMAC-SHA256 usando el App Secret. Lo envía
 * en el header X-Hub-Signature-256 como "sha256=<hex>".
 *
 * Devuelve true si la firma es válida.
 */
export function verifyWhatsAppSignature(
  rawBody: string | Buffer,
  signatureHeader: string,
  appSecret: string,
): boolean {
  if (!signatureHeader || !appSecret) return false;
  if (!signatureHeader.startsWith('sha256=')) return false;

  const expectedSig = signatureHeader.slice('sha256='.length);
  if (expectedSig.length !== 64) return false;

  const computed = createHmac('sha256', appSecret).update(rawBody).digest('hex');

  // Comparación timing-safe
  const a = Buffer.from(expectedSig, 'hex');
  const b = Buffer.from(computed, 'hex');
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Tipos de eventos WhatsApp que Gainora maneja.
 */
export type WhatsAppEventKind = 'incoming-message' | 'message-status' | 'unknown';

export interface WhatsAppIncomingMessage {
  /** ID único del mensaje */
  id: string;
  /** Número del remitente E.164 */
  fromPhone: string;
  /** Tipo: text, image, audio, document, etc. */
  type: 'text' | 'image' | 'audio' | 'document' | 'other';
  /** Texto del mensaje (si type=text) */
  text?: string;
  /** Timestamp ISO */
  timestamp: string;
}

export interface ParsedWebhookEvent {
  kind: WhatsAppEventKind;
  messages: WhatsAppIncomingMessage[];
}

/**
 * Parsea el JSON crudo del webhook de WhatsApp Business Cloud y extrae
 * los mensajes entrantes.
 *
 * Estructura del webhook:
 *   { entry: [{ changes: [{ value: { messages: [...] } }] }] }
 */
export function parseIncomingWebhook(body: unknown): ParsedWebhookEvent {
  const messages: WhatsAppIncomingMessage[] = [];

  if (!body || typeof body !== 'object') {
    return { kind: 'unknown', messages };
  }

  const entries = (body as { entry?: unknown[] }).entry;
  if (!Array.isArray(entries)) return { kind: 'unknown', messages };

  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue;
    const changes = (entry as { changes?: unknown[] }).changes;
    if (!Array.isArray(changes)) continue;

    for (const change of changes) {
      if (!change || typeof change !== 'object') continue;
      const value = (change as { value?: unknown }).value;
      if (!value || typeof value !== 'object') continue;

      const msgs = (value as { messages?: unknown[] }).messages;
      if (!Array.isArray(msgs)) continue;

      for (const m of msgs) {
        if (!m || typeof m !== 'object') continue;
        const mObj = m as {
          id?: string;
          from?: string;
          type?: string;
          timestamp?: string;
          text?: { body?: string };
        };
        if (!mObj.id || !mObj.from) continue;

        const message: WhatsAppIncomingMessage = {
          id: mObj.id,
          fromPhone: mObj.from,
          type:
            mObj.type === 'text' ||
            mObj.type === 'image' ||
            mObj.type === 'audio' ||
            mObj.type === 'document'
              ? mObj.type
              : 'other',
          timestamp: mObj.timestamp ?? new Date().toISOString(),
        };

        if (mObj.text?.body) {
          message.text = mObj.text.body;
        }

        messages.push(message);
      }
    }
  }

  return {
    kind: messages.length > 0 ? 'incoming-message' : 'unknown',
    messages,
  };
}
