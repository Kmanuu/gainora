import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { idempotency } from './idempotency.js';

// Mock de Prisma: lo intercepto via import dinámico para no acoplarme al
// cliente real. Aquí testeo el FLUJO del middleware, no la integración con DB.

vi.mock('../lib/prisma.js', () => {
  const store: Record<
    string,
    {
      id: string;
      tenantId: string;
      scope: string;
      key: string;
      statusCode: number;
      responseBody: unknown;
      expiresAt: Date;
    }
  > = {};
  const compositeKey = (tenantId: string, scope: string, key: string) =>
    `${tenantId}|${scope}|${key}`;
  return {
    default: {
      idempotencyKey: {
        async findUnique({
          where,
        }: {
          where: { tenantId_scope_key: { tenantId: string; scope: string; key: string } };
        }) {
          const k = compositeKey(
            where.tenantId_scope_key.tenantId,
            where.tenantId_scope_key.scope,
            where.tenantId_scope_key.key,
          );
          return store[k] ?? null;
        },
        async create({ data }: { data: Omit<(typeof store)[string], 'id'> }) {
          const k = compositeKey(data.tenantId, data.scope, data.key);
          const id = `id-${Object.keys(store).length}`;
          store[k] = { id, ...data };
          return store[k];
        },
        async delete({ where }: { where: { id: string } }) {
          for (const [k, v] of Object.entries(store)) {
            if (v.id === where.id) {
              delete store[k];
              return v;
            }
          }
          throw new Error('not found');
        },
      },
      __test_reset() {
        for (const k of Object.keys(store)) delete store[k];
      },
    },
  };
});

interface MockResponse extends Partial<Response> {
  __status: number;
  __body: unknown;
}

function makeReq(headers: Record<string, string>, tenantId: string | null): Request {
  return {
    header: (name: string) => headers[name] ?? headers[name.toLowerCase()] ?? undefined,
    user: tenantId ? { tenantId } : undefined,
  } as unknown as Request;
}

function makeRes(): MockResponse {
  const res: Partial<MockResponse> = {
    __status: 0,
    __body: undefined,
    statusCode: 200,
  };
  res.status = function (code: number) {
    (res as MockResponse).__status = code;
    res.statusCode = code;
    return res as Response;
  };
  res.json = function (body: unknown) {
    (res as MockResponse).__body = body;
    return res as Response;
  };
  return res as MockResponse;
}

async function runMiddleware(req: Request, res: Response, mw: ReturnType<typeof idempotency>) {
  let nextCalled = false;
  let nextError: unknown = null;
  const next: NextFunction = (err?: unknown) => {
    nextCalled = true;
    if (err) nextError = err;
  };
  await mw(req, res, next);
  return { nextCalled, nextError };
}

describe('idempotency middleware', () => {
  beforeEach(async () => {
    const prismaMod = await import('../lib/prisma.js');
    // @ts-expect-error __test_reset solo existe en el mock
    prismaMod.default.__test_reset?.();
  });

  it('sin Idempotency-Key, deja pasar la request normalmente', async () => {
    const mw = idempotency('test.scope');
    const req = makeReq({}, 'tenant-1');
    const res = makeRes();
    const { nextCalled } = await runMiddleware(req, res as Response, mw);
    expect(nextCalled).toBe(true);
  });

  it('con key nueva, ejecuta handler y persiste la respuesta', async () => {
    const mw = idempotency('test.scope');
    const req = makeReq({ 'Idempotency-Key': 'abc-123' }, 'tenant-1');
    const res = makeRes();
    const { nextCalled } = await runMiddleware(req, res as Response, mw);
    expect(nextCalled).toBe(true);
    // Simulamos el handler respondiendo
    res.status?.(201);
    res.json?.({ id: 'inv-1', number: 42 });
    // Esperamos al microtask que persiste
    await new Promise((r) => setTimeout(r, 10));
    // Segunda llamada con misma key debería devolver lo cacheado
    const req2 = makeReq({ 'Idempotency-Key': 'abc-123' }, 'tenant-1');
    const res2 = makeRes();
    const { nextCalled: nc2 } = await runMiddleware(req2, res2 as Response, mw);
    expect(nc2).toBe(false); // handler NO ejecutado
    expect(res2.__status).toBe(201);
    expect(res2.__body).toEqual({ id: 'inv-1', number: 42 });
  });

  it('mismo key en distinto tenant NO colisiona', async () => {
    const mw = idempotency('test.scope');
    const req1 = makeReq({ 'Idempotency-Key': 'same-key' }, 'tenant-A');
    const res1 = makeRes();
    await runMiddleware(req1, res1 as Response, mw);
    res1.status?.(200);
    res1.json?.({ tenant: 'A' });
    await new Promise((r) => setTimeout(r, 10));

    const req2 = makeReq({ 'Idempotency-Key': 'same-key' }, 'tenant-B');
    const res2 = makeRes();
    const { nextCalled } = await runMiddleware(req2, res2 as Response, mw);
    expect(nextCalled).toBe(true); // distinto tenant → ejecuta de nuevo
  });

  it('mismo key en distinto scope NO colisiona', async () => {
    const mw1 = idempotency('scope.a');
    const mw2 = idempotency('scope.b');
    const req1 = makeReq({ 'Idempotency-Key': 'key-1' }, 'tenant-1');
    const res1 = makeRes();
    await runMiddleware(req1, res1 as Response, mw1);
    res1.status?.(200);
    res1.json?.({ scope: 'a' });
    await new Promise((r) => setTimeout(r, 10));

    const req2 = makeReq({ 'Idempotency-Key': 'key-1' }, 'tenant-1');
    const res2 = makeRes();
    const { nextCalled } = await runMiddleware(req2, res2 as Response, mw2);
    expect(nextCalled).toBe(true);
  });

  it('rechaza key demasiado larga con 400', async () => {
    const mw = idempotency('test.scope');
    const huge = 'a'.repeat(201);
    const req = makeReq({ 'Idempotency-Key': huge }, 'tenant-1');
    const res = makeRes();
    await runMiddleware(req, res as Response, mw);
    expect(res.__status).toBe(400);
  });

  it('errores 5xx del handler NO se persisten (deben poder reintentarse)', async () => {
    const mw = idempotency('test.scope');
    const req = makeReq({ 'Idempotency-Key': 'transient-fail' }, 'tenant-1');
    const res = makeRes();
    await runMiddleware(req, res as Response, mw);
    res.status?.(500);
    res.json?.({ error: 'transient' });
    await new Promise((r) => setTimeout(r, 10));

    const req2 = makeReq({ 'Idempotency-Key': 'transient-fail' }, 'tenant-1');
    const res2 = makeRes();
    const { nextCalled } = await runMiddleware(req2, res2 as Response, mw);
    expect(nextCalled).toBe(true); // retry permitido
  });

  it('errores 4xx SÍ se persisten (validación es respuesta válida)', async () => {
    const mw = idempotency('test.scope');
    const req = makeReq({ 'Idempotency-Key': 'bad-req' }, 'tenant-1');
    const res = makeRes();
    await runMiddleware(req, res as Response, mw);
    res.status?.(400);
    res.json?.({ error: 'invalid' });
    await new Promise((r) => setTimeout(r, 10));

    const req2 = makeReq({ 'Idempotency-Key': 'bad-req' }, 'tenant-1');
    const res2 = makeRes();
    const { nextCalled } = await runMiddleware(req2, res2 as Response, mw);
    expect(nextCalled).toBe(false);
    expect(res2.__status).toBe(400);
  });
});
