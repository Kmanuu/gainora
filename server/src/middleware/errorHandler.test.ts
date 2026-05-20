import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AppError, errorHandler, prismaErrorToHuman } from './errorHandler.js';

function mockRes() {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
  return res as unknown as import('express').Response & {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  };
}

const next = vi.fn();
const req = {} as import('express').Request;

describe('errorHandler — AppError', () => {
  beforeEach(() => vi.clearAllMocks());

  it('respeta statusCode y mensaje del AppError', () => {
    const res = mockRes();
    errorHandler(new AppError(404, 'Cliente no encontrado'), req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'Cliente no encontrado' });
  });

  it('soporta cualquier statusCode válido (422, 409, 401...)', () => {
    const res = mockRes();
    errorHandler(new AppError(422, 'Importe inválido'), req, res, next);
    expect(res.status).toHaveBeenCalledWith(422);
    expect(res.json).toHaveBeenCalledWith({ error: 'Importe inválido' });
  });
});

describe('prismaErrorToHuman', () => {
  it('P2002 (unique constraint) → 409 con campos afectados', () => {
    const result = prismaErrorToHuman({
      code: 'P2002',
      meta: { target: ['tenant_id', 'tax_id'] },
    });
    expect(result.statusCode).toBe(409);
    expect(result.message).toMatch(/Ya existe un registro/i);
    expect(result.message).toContain('tenant_id, tax_id');
  });

  it('P2002 sin meta target devuelve mensaje genérico de duplicado', () => {
    const result = prismaErrorToHuman({ code: 'P2002' });
    expect(result.statusCode).toBe(409);
    expect(result.message).toMatch(/Ya existe un registro/i);
  });

  it('P2003 (foreign key) → 409 explicando dependencias', () => {
    const result = prismaErrorToHuman({ code: 'P2003' });
    expect(result.statusCode).toBe(409);
    expect(result.message).toMatch(/datos relacionados/i);
  });

  it('P2025 (record not found) → 404', () => {
    const result = prismaErrorToHuman({ code: 'P2025' });
    expect(result.statusCode).toBe(404);
    expect(result.message).toMatch(/no existe/i);
  });

  it('P2034 (write conflict) → 503 con sugerencia de reintento', () => {
    const result = prismaErrorToHuman({ code: 'P2034' });
    expect(result.statusCode).toBe(503);
    expect(result.message).toMatch(/inténtalo de nuevo/i);
  });

  it('código Prisma desconocido → 400 con mensaje genérico humano', () => {
    const result = prismaErrorToHuman({ code: 'P9999' });
    expect(result.statusCode).toBe(400);
    expect(result.message).toMatch(/base de datos/i);
  });
});

describe('errorHandler — Prisma errors detectados estructuralmente', () => {
  beforeEach(() => vi.clearAllMocks());

  it('detecta PrismaClientKnownRequestError sin importar el paquete', () => {
    const prismaErr = {
      name: 'PrismaClientKnownRequestError',
      code: 'P2002',
      meta: { target: ['email'] },
      message: 'Unique constraint failed',
    };
    const res = mockRes();
    errorHandler(prismaErr, req, res, next);

    expect(res.status).toHaveBeenCalledWith(409);
    const payload = (res.json as ReturnType<typeof vi.fn>).mock.calls[0]![0] as { error: string };
    expect(payload.error).toMatch(/Ya existe un registro/);
    expect(payload.error).toContain('email');
  });
});

describe('errorHandler — fallback 500 con referencia', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('error desconocido → 500 + referencia + sin mensaje crudo expuesto', () => {
    const res = mockRes();
    errorHandler(new Error('SECRETO INTERNO no expuesto'), req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    const payload = (res.json as ReturnType<typeof vi.fn>).mock.calls[0]![0] as {
      error: string;
      ref: string;
    };
    expect(payload.error).toMatch(/inesperado/i);
    expect(payload.error).not.toContain('SECRETO INTERNO');
    expect(payload.ref).toMatch(/^err-/);
  });

  it('logea el error original con la referencia para correlación', () => {
    const res = mockRes();
    const spy = vi.spyOn(console, 'error');
    const err = new Error('detalles técnicos');
    errorHandler(err, req, res, next);

    expect(spy).toHaveBeenCalled();
    const logArgs = spy.mock.calls[0]!;
    expect(logArgs[0]).toMatch(/^\[err-/);
    expect(logArgs[1]).toBe(err);
  });
});
