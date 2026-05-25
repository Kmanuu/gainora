// ============================================================================
// webhookHmac.ts — Firma HMAC de webhooks salientes Gainora → integrador
// ============================================================================
// PLAN_UNICIDAD Ola U10.2 — cuando una factura se cobra, Gainora envía
// webhook al endpoint del integrador. El integrador valida la firma HMAC
// para asegurar que el webhook viene de Gainora, no de un atacante.
//
// Patrón estilo Stripe: header X-Gainora-Signature: t=<timestamp>,v1=<hmac>
// ============================================================================

import { createHmac, timingSafeEqual } from 'node:crypto';

export type WebhookEventType =
  | 'invoice.created'
  | 'invoice.issued'
  | 'invoice.paid'
  | 'invoice.voided'
  | 'expense.created'
  | 'payment.received'
  | 'tax.deadline.approaching'
  | 'verifactu.validated'
  | 'verifactu.rejected';

export interface WebhookPayload {
  event: WebhookEventType;
  /** ID único del evento — para idempotencia */
  eventId: string;
  /** Timestamp ISO de cuando se generó el evento */
  occurredAt: string;
  /** Tenant ID */
  tenantId: string;
  /** Datos del evento */
  data: Record<string, unknown>;
}

/**
 * Genera firma HMAC del payload.
 * Formato: t=<unix_ts>,v1=<hex_sig>
 * El secret se asigna al webhook subscription cuando el usuario lo crea.
 */
export function signWebhookPayload(
  payload: WebhookPayload,
  secret: string,
  now: Date = new Date(),
): { signature: string; signedPayload: string } {
  const timestamp = Math.floor(now.getTime() / 1000);
  const payloadStr = JSON.stringify(payload);
  const signedPayload = `${timestamp}.${payloadStr}`;
  const sig = createHmac('sha256', secret).update(signedPayload).digest('hex');
  return {
    signature: `t=${timestamp},v1=${sig}`,
    signedPayload: payloadStr,
  };
}

/**
 * El integrador llama esto en su endpoint para validar.
 * Compara timing-safe + verifica que timestamp no sea de hace >5 min.
 */
export interface VerifyWebhookOptions {
  /** Tolerancia en segundos entre timestamp y now (default 5 min) */
  toleranceSeconds?: number;
  /** Fecha actual (inyectable para tests) */
  now?: Date;
}

export function verifyWebhookSignature(
  body: string,
  signatureHeader: string,
  secret: string,
  options: VerifyWebhookOptions = {},
): { valid: boolean; reason?: string } {
  const tolerance = options.toleranceSeconds ?? 300;
  const now = options.now ?? new Date();

  // Parse signature header
  const parts = signatureHeader.split(',');
  let timestamp: number | null = null;
  let signature: string | null = null;
  for (const p of parts) {
    const [k, v] = p.split('=');
    if (k === 't' && v) timestamp = parseInt(v, 10);
    if (k === 'v1' && v) signature = v;
  }

  if (timestamp === null || signature === null) {
    return { valid: false, reason: 'Header malformado — falta t o v1' };
  }
  if (signature.length !== 64) {
    return { valid: false, reason: 'Firma con longitud incorrecta' };
  }

  // Validar timestamp
  const nowSec = Math.floor(now.getTime() / 1000);
  if (Math.abs(nowSec - timestamp) > tolerance) {
    return { valid: false, reason: 'Timestamp fuera de tolerancia (replay attack?)' };
  }

  // Recalcular firma
  const signedPayload = `${timestamp}.${body}`;
  const expected = createHmac('sha256', secret).update(signedPayload).digest('hex');

  try {
    const a = Buffer.from(signature, 'hex');
    const b = Buffer.from(expected, 'hex');
    if (a.length !== b.length) return { valid: false, reason: 'longitud distinta' };
    if (!timingSafeEqual(a, b)) return { valid: false, reason: 'firma incorrecta' };
    return { valid: true };
  } catch {
    return { valid: false, reason: 'firma no hex válida' };
  }
}

/**
 * Genera secret para nuevo webhook subscription.
 */
export function generateWebhookSecret(): string {
  return `whsec_${Array.from({ length: 32 }, () =>
    Math.floor(Math.random() * 16).toString(16),
  ).join('')}`;
}
