// ============================================================================
// idempotencyCleanupCron.ts — purga periódica de claves caducadas
// ============================================================================
// V1.4 del PLAN_MARATON ola 1. El middleware idempotency() guarda registros
// con expiresAt = NOW() + 24h. Si nadie vuelve a usar la key después de
// caducar, queda en la tabla acumulándose para siempre.
//
// Marcus exige un job que las purgue. Corre cada hora — barato y seguro,
// porque la operación es un DELETE indexado por expires_at.
//
// La lógica pura está en `purgeExpiredIdempotencyKeys` para poder testearla
// con un mock de Prisma sin levantar la DB real.
// ============================================================================

import cron from 'node-cron';
import prisma from '../lib/prisma.js';

const CRON_EXPRESSION = '17 * * * *'; // minuto 17 de cada hora — evita
// colisionar con cron de las en-punto que otros jobs usen.

export interface PurgeDeps {
  deleteExpired: (now: Date) => Promise<number>;
}

/**
 * Purga keys con expiresAt < now. Devuelve cuántas se borraron.
 * Función pura sobre la dependencia inyectada, testeable sin DB.
 */
export async function purgeExpiredIdempotencyKeys(
  deps: PurgeDeps,
  now: Date = new Date(),
): Promise<number> {
  return deps.deleteExpired(now);
}

export function startIdempotencyCleanupCron(): void {
  if (process.env.NODE_ENV === 'test') return;

  cron.schedule(
    CRON_EXPRESSION,
    async () => {
      const startedAt = new Date();
      try {
        const count = await purgeExpiredIdempotencyKeys({
          deleteExpired: async (now) => {
            const result = await prisma.idempotencyKey.deleteMany({
              where: { expiresAt: { lt: now } },
            });
            return result.count;
          },
        });
        if (count > 0) {
          console.log(
            `[cron:idempotencyCleanup] ${count} keys caducadas borradas en ${
              Date.now() - startedAt.getTime()
            }ms`,
          );
        }
      } catch (err) {
        console.error(`[cron:idempotencyCleanup] error: ${(err as Error).message}`);
      }
    },
    { timezone: 'Europe/Madrid' },
  );

  console.log(`[cron:idempotencyCleanup] programado @ ${CRON_EXPRESSION} Europe/Madrid`);
}
