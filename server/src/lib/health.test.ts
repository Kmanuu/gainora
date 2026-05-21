import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('./prisma.js', () => {
  let dbWorks = true;
  let migrationsCount = 5;
  return {
    default: {
      async $queryRaw(strings: TemplateStringsArray, ..._values: unknown[]) {
        const sql = strings.join('?');
        if (!dbWorks) throw new Error('connection refused');
        if (sql.includes('_prisma_migrations')) {
          return [{ count: BigInt(migrationsCount) }];
        }
        return [{ '?column?': 1 }];
      },
      __setDbWorks(v: boolean) {
        dbWorks = v;
      },
      __setMigrationsCount(n: number) {
        migrationsCount = n;
      },
    },
  };
});

import { healthHandler, livenessHandler } from './health.js';

interface MockRes {
  status: (n: number) => MockRes;
  json: (b: unknown) => MockRes;
  __status: number;
  __body: unknown;
}

function makeRes(): MockRes {
  const res = {
    __status: 200,
    __body: undefined as unknown,
  } as MockRes;
  res.status = (n: number) => {
    res.__status = n;
    return res;
  };
  res.json = (b: unknown) => {
    res.__body = b;
    return res;
  };
  return res;
}

describe('healthHandler', () => {
  beforeEach(async () => {
    const prismaMod = await import('./prisma.js');
    // @ts-expect-error mock helpers
    prismaMod.default.__setDbWorks(true);
    // @ts-expect-error mock helpers
    prismaMod.default.__setMigrationsCount(5);
  });

  it('responde 200 con status=ok cuando DB y migraciones van bien', async () => {
    const res = makeRes();
    await healthHandler({} as never, res as never);
    expect(res.__status).toBe(200);
    const body = res.__body as { status: string; checks: { db: { ok: boolean } } };
    expect(body.status).toBe('ok');
    expect(body.checks.db.ok).toBe(true);
  });

  it('responde 503 con status=degraded si la DB falla', async () => {
    const prismaMod = await import('./prisma.js');
    // @ts-expect-error
    prismaMod.default.__setDbWorks(false);
    const res = makeRes();
    await healthHandler({} as never, res as never);
    expect(res.__status).toBe(503);
    const body = res.__body as { status: string };
    expect(body.status).toBe('degraded');
  });

  it('incluye uptimeSeconds y timestamp', async () => {
    const res = makeRes();
    await healthHandler({} as never, res as never);
    const body = res.__body as { uptimeSeconds: number; timestamp: string };
    expect(typeof body.uptimeSeconds).toBe('number');
    expect(body.uptimeSeconds).toBeGreaterThanOrEqual(0);
    expect(body.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});

describe('livenessHandler', () => {
  it('siempre responde 200 con status=alive sin tocar DB', () => {
    const res = makeRes();
    livenessHandler({} as never, res as never);
    expect(res.__body).toMatchObject({ status: 'alive' });
  });
});
