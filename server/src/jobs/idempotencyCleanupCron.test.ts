import { describe, it, expect, vi } from 'vitest';
import { purgeExpiredIdempotencyKeys } from './idempotencyCleanupCron';

// idempotencyCleanupCron.ts importa prisma al nivel del módulo para el cron
// productivo. purgeExpiredIdempotencyKeys usa inyección de dependencias, así
// que mockear prisma evita inicializar el cliente real sin DATABASE_URL.
vi.mock('../lib/prisma.js', () => ({ default: {} }));

describe('purgeExpiredIdempotencyKeys', () => {
  it('invoca deleteExpired con el now actual y devuelve el conteo', async () => {
    const now = new Date('2026-05-25T12:00:00Z');
    const deleteExpired = vi.fn(async () => 7);

    const count = await purgeExpiredIdempotencyKeys({ deleteExpired }, now);

    expect(count).toBe(7);
    expect(deleteExpired).toHaveBeenCalledWith(now);
    expect(deleteExpired).toHaveBeenCalledTimes(1);
  });

  it('usa new Date() si no se pasa now', async () => {
    const deleteExpired = vi.fn(async () => 0);

    const before = Date.now();
    await purgeExpiredIdempotencyKeys({ deleteExpired });
    const after = Date.now();

    expect(deleteExpired).toHaveBeenCalledTimes(1);
    const arg = (deleteExpired.mock.calls as unknown as [Date][])[0]![0];
    expect(arg.getTime()).toBeGreaterThanOrEqual(before);
    expect(arg.getTime()).toBeLessThanOrEqual(after);
  });

  it('propaga errores del deps', async () => {
    const deleteExpired = vi.fn(async () => {
      throw new Error('DB caída');
    });

    await expect(purgeExpiredIdempotencyKeys({ deleteExpired })).rejects.toThrow('DB caída');
  });

  it('devuelve 0 si no hay nada que purgar', async () => {
    const deleteExpired = vi.fn(async () => 0);
    const count = await purgeExpiredIdempotencyKeys({ deleteExpired });
    expect(count).toBe(0);
  });
});
