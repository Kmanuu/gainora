// ============================================================================
// notificationService.ts — Inbox de notificaciones (sin Prisma todavía)
// ============================================================================
// PLAN_MARATON ola 6.3 — capa pura para mantener notificaciones por tenant.
// Las inserta el orquestador (fiscalOpportunities + verifactu rejections +
// calendario plazos AEAT) y el frontend lee + marca como leídas.
//
// Las dependencias de persistencia se inyectan — esto permite tests sin DB
// y permite a Manuel elegir si va a Prisma, a Redis, o a archivos.
//
// Schema sugerido (cuando se active) en docs/NOTIFICATIONS_SCHEMA.md.
// ============================================================================

import type { Insight, InsightSeverity } from './fiscalOpportunities.js';

export type NotificationKind =
  | 'fiscal-insight'
  | 'verifactu-rejected'
  | 'deadline-approaching'
  | 'invoice-paid'
  | 'manual';

export interface Notification {
  id: string;
  tenantId: string;
  kind: NotificationKind;
  severity: InsightSeverity;
  title: string;
  body: string;
  /** Identificador estable para deduplicación. Dos notificaciones con
   *  mismo (tenantId, dedupKey) son la misma — no se inserta duplicado. */
  dedupKey: string;
  metadata?: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationDeps {
  /** Devuelve notificación con mismo dedupKey si existe (para no duplicar). */
  findByDedupKey: (tenantId: string, dedupKey: string) => Promise<Notification | null>;
  insert: (n: Omit<Notification, 'id' | 'createdAt' | 'readAt'>) => Promise<Notification>;
  list: (
    tenantId: string,
    opts: { unreadOnly?: boolean; limit?: number },
  ) => Promise<Notification[]>;
  markRead: (tenantId: string, id: string) => Promise<void>;
}

/**
 * Convierte un Insight en una Notification y la inserta (si no existe ya
 * por dedupKey). Devuelve la inserción o el record existente.
 */
export async function publishInsightAsNotification(
  tenantId: string,
  insight: Insight,
  deps: NotificationDeps,
): Promise<Notification> {
  const dedupKey = `insight:${insight.ruleId}:${stableHash(insight.metadata)}`;
  const existing = await deps.findByDedupKey(tenantId, dedupKey);
  if (existing) return existing;
  return deps.insert({
    tenantId,
    kind: 'fiscal-insight',
    severity: insight.severity,
    title: insight.title,
    body: insight.body,
    dedupKey,
    metadata: insight.metadata,
  });
}

/**
 * Hash estable y determinista de un objeto pequeño — para dedupKey.
 * No es criptográfico, solo estabilidad: mismo objeto → misma string.
 */
export function stableHash(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value !== 'object') return String(value);
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  return entries.map(([k, v]) => `${k}=${stableHash(v)}`).join('|');
}

/**
 * Lista las notificaciones no leídas, ordenadas por severity (critical
 * → warning → info) y por createdAt desc dentro de cada severity.
 */
export async function listUnreadSorted(
  tenantId: string,
  deps: NotificationDeps,
  limit = 50,
): Promise<Notification[]> {
  const all = await deps.list(tenantId, { unreadOnly: true, limit });
  const order: Record<InsightSeverity, number> = { critical: 0, warning: 1, info: 2 };
  return all.sort((a, b) => {
    const sev = order[a.severity] - order[b.severity];
    if (sev !== 0) return sev;
    return b.createdAt.localeCompare(a.createdAt);
  });
}
