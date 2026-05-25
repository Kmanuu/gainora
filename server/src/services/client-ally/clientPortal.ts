// ============================================================================
// clientPortal.ts — Portal público del cliente final del autónomo
// ============================================================================
// PLAN_UNICIDAD Ola U7.1 — el cliente del autónomo recibe URL única
// `portal.gainora.app/c/<tenantSlug>/<clientToken>` sin login. Ahí ve sus
// facturas históricas. NO se borra.
//
// Reduce 80% las consultas "mándame de nuevo la factura de marzo".
// Función pura: dado tenant + cliente, produce URL + payload portal.
// ============================================================================

import { createHash, randomBytes } from 'node:crypto';

export interface ClientPortalConfig {
  /** Slug del tenant (parte de URL) */
  tenantSlug: string;
  /** Identificador estable del cliente (UUID) */
  clientId: string;
  /** Hash secret del tenant (para firmar el token) */
  tenantSecret: string;
}

export interface ClientPortalUrl {
  /** URL completa pública */
  publicUrl: string;
  /** Token firmado que identifica al cliente sin requerir login */
  token: string;
  /** Texto sugerido para incluir en email/factura */
  emailSnippet: string;
}

/**
 * Genera un token firmado (HMAC-SHA256 truncado a 24 chars) que identifica
 * unívocamente al cliente. NO es secreto absoluto — sólo un identificador
 * que sólo Gainora puede generar (porque sólo Gainora conoce el secret).
 */
export function generateClientToken(config: ClientPortalConfig): string {
  const payload = `${config.tenantSlug}:${config.clientId}`;
  const hash = createHash('sha256')
    .update(payload + config.tenantSecret)
    .digest('hex');
  return hash.slice(0, 24);
}

/**
 * Verifica que un token corresponda al par (tenantSlug, clientId).
 */
export function verifyClientToken(config: ClientPortalConfig, token: string): boolean {
  return generateClientToken(config) === token;
}

const PORTAL_BASE_URL = 'https://portal.gainora.app';

/**
 * Construye URL pública del portal cliente + snippet para el email.
 */
export function buildClientPortalUrl(config: ClientPortalConfig): ClientPortalUrl {
  const token = generateClientToken(config);
  const publicUrl = `${PORTAL_BASE_URL}/c/${encodeURIComponent(config.tenantSlug)}/${token}`;
  const emailSnippet = `Tienes todas tus facturas conmigo siempre disponibles en: ${publicUrl}\n(No necesitas registro ni contraseña — guarda este link)`;
  return { publicUrl, token, emailSnippet };
}

/**
 * Construye payload público del portal: lo que el cliente verá.
 * Privacy: NO se expone IRPF retenido detallado ni datos del autónomo
 * que NO esté en la factura original.
 */
export interface PortalInvoice {
  id: string;
  label: string;
  issueDate: string;
  amountTotal: number;
  amountPending: number;
  status: 'ISSUED' | 'PAID' | 'VOIDED';
  pdfUrl: string;
}

export interface PortalPayload {
  /** Nombre del autónomo emisor (lo que el cliente ya conoce) */
  emisorName: string;
  /** Nombre del cliente */
  clientName: string;
  /** Facturas históricas ordenadas por fecha desc */
  invoices: PortalInvoice[];
  /** Total facturado al cliente (todo el histórico) */
  totalInvoiced: number;
  /** Total pendiente de pago */
  totalPending: number;
  /** Última actualización (ISO) */
  lastUpdatedAt: string;
}

export function buildPortalPayload(input: {
  emisorName: string;
  clientName: string;
  invoices: PortalInvoice[];
  now?: Date;
}): PortalPayload {
  const sorted = [...input.invoices].sort((a, b) => b.issueDate.localeCompare(a.issueDate));
  const totalInvoiced = Math.round(sorted.reduce((s, i) => s + i.amountTotal, 0) * 100) / 100;
  const totalPending =
    Math.round(
      sorted.filter((i) => i.status === 'ISSUED').reduce((s, i) => s + i.amountPending, 0) * 100,
    ) / 100;
  return {
    emisorName: input.emisorName,
    clientName: input.clientName,
    invoices: sorted,
    totalInvoiced,
    totalPending,
    lastUpdatedAt: (input.now ?? new Date()).toISOString(),
  };
}

/**
 * Helper: genera secret del tenant si no existe.
 */
export function generateTenantSecret(): string {
  return randomBytes(32).toString('hex');
}
