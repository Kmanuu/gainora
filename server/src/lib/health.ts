// ============================================================================
// health.ts — Healthcheck endpoint con métricas de subsistemas
// ============================================================================
// V0.5 del roadmap maestro. Marcus exige esto como P0: sin un healthcheck
// observable desde fuera, los errores en producción son ciegos.
//
// Devuelve:
//   - status: 'ok' si todo va bien, 'degraded' si algún subsistema no responde
//   - timestamp: ahora
//   - uptime: segundos desde el boot
//   - checks:
//       - db: ping a Postgres (SELECT 1)
//       - migrations: nº de migraciones aplicadas (heurística de estado)
// ============================================================================

import type { Request, Response } from 'express';
import prisma from './prisma.js';

const bootTime = Date.now();

interface CheckResult {
  ok: boolean;
  latencyMs?: number;
  detail?: string;
  error?: string;
}

async function checkDb(): Promise<CheckResult> {
  const start = Date.now();
  try {
    // SELECT 1 — la query más barata posible
    await prisma.$queryRaw`SELECT 1`;
    return { ok: true, latencyMs: Date.now() - start };
  } catch (e) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      error: e instanceof Error ? e.message : 'unknown',
    };
  }
}

async function checkMigrations(): Promise<CheckResult> {
  try {
    // Cuenta migraciones aplicadas. Si no podemos leer la tabla, algo va mal.
    const result = await prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*)::bigint as count FROM "_prisma_migrations" WHERE finished_at IS NOT NULL
    `;
    const n = Number(result[0]?.count ?? 0);
    return { ok: n > 0, detail: `${n} migrations applied` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'unknown' };
  }
}

export async function healthHandler(_req: Request, res: Response): Promise<void> {
  const [db, migrations] = await Promise.all([checkDb(), checkMigrations()]);
  const allOk = db.ok && migrations.ok;
  res.status(allOk ? 200 : 503).json({
    status: allOk ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor((Date.now() - bootTime) / 1000),
    checks: { db, migrations },
  });
}

/** Liveness simple — sin tocar DB. Para load balancers que solo quieren saber
 *  "el proceso está vivo". /api/health/live siempre devuelve 200 si el proceso
 *  responde. */
export function livenessHandler(_req: Request, res: Response): void {
  res.json({ status: 'alive', uptimeSeconds: Math.floor((Date.now() - bootTime) / 1000) });
}
