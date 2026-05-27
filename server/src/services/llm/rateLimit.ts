// ============================================================================
// rateLimit.ts — Rate limiting por usuario en memoria (Redis a futuro)
// ============================================================================
// Limita peticiones por usuario en una ventana móvil. Para MVP. En producción
// con multi-instancia, migrar a Redis.
//
// Límites por plan:
//   FREE      → 5 req/día
//   ESSENTIAL → 20 req/día
//   PRO       → 200 req/día
//   MAX       → ilimitado (-1)
// ============================================================================

const HITS = new Map<string, { count: number; resetAt: number }>();

const LIMITS: Record<string, number> = {
  FREE: 5,
  ESSENTIAL: 20,
  STARTER: 5,
  GROWTH: 200,
  PRO: 200,
  EMPIRE: -1,
  MAX: -1,
};

const WINDOW_MS = 24 * 60 * 60 * 1000;

export interface RateCheckResult {
  allowed: boolean;
  remaining: number;
  limit: number;
  resetAt: number;
}

export function checkRate(userId: string, plan: string = 'FREE'): RateCheckResult {
  const limit = LIMITS[plan.toUpperCase()] ?? LIMITS.FREE;
  if (limit === -1) {
    return { allowed: true, remaining: Infinity, limit: -1, resetAt: 0 };
  }

  const now = Date.now();
  const cur = HITS.get(userId);
  if (!cur || cur.resetAt <= now) {
    return { allowed: true, remaining: limit - 1, limit, resetAt: now + WINDOW_MS };
  }
  if (cur.count >= limit) {
    return { allowed: false, remaining: 0, limit, resetAt: cur.resetAt };
  }
  return { allowed: true, remaining: limit - cur.count - 1, limit, resetAt: cur.resetAt };
}

export function recordHit(userId: string, plan: string = 'FREE'): void {
  const limit = LIMITS[plan.toUpperCase()] ?? LIMITS.FREE;
  if (limit === -1) return;

  const now = Date.now();
  const cur = HITS.get(userId);
  if (!cur || cur.resetAt <= now) {
    HITS.set(userId, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    cur.count += 1;
    HITS.set(userId, cur);
  }
}

export function resetRate(userId: string): void {
  HITS.delete(userId);
}

export function _clear(): void {
  HITS.clear();
}
