// ============================================================================
// insightsCache.ts — Caché en memoria de insights IA por tenant
// ============================================================================
// Evita llamar a Gemini en cada carga del dashboard. Los insights se generan
// una vez y se sirven durante 30 minutos. El cron de las 03:00 los invalida
// implícitamente al día siguiente (TTL > tiempo entre crons).
//
// Para producción multi-instancia migrar a Redis. Este caché es per-proceso.
// ============================================================================

import type { NightlyInsightsResult } from './aiNightlyInsights.js';

const TTL_MS = 30 * 60 * 1000; // 30 minutos

interface CacheEntry {
  insights: NightlyInsightsResult;
  cachedAt: number;
  expiresAt: number;
}

const store = new Map<string, CacheEntry>();

export function getCachedInsights(tenantId: string): NightlyInsightsResult | null {
  const entry = store.get(tenantId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(tenantId);
    return null;
  }
  return entry.insights;
}

export function setCachedInsights(tenantId: string, insights: NightlyInsightsResult): void {
  const now = Date.now();
  store.set(tenantId, {
    insights,
    cachedAt: now,
    expiresAt: now + TTL_MS,
  });
}

export function invalidateTenant(tenantId: string): void {
  store.delete(tenantId);
}

export function getCacheAge(tenantId: string): number | null {
  const entry = store.get(tenantId);
  if (!entry) return null;
  return Date.now() - entry.cachedAt;
}

/** Solo para tests */
export function _clearAll(): void {
  store.clear();
}
