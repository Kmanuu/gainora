import { Request, Response, NextFunction } from 'express';

/**
 * Error de dominio con código HTTP. El mensaje DEBE ser legible para humanos
 * (no códigos crípticos): es lo que el cliente final ve.
 */
export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

/**
 * Detección estructural de errores conocidos de Prisma. Evita acoplarse al
 * export concreto de `@prisma/client` (que cambia entre versiones).
 */
interface PrismaKnownError {
  code: string;
  meta?: Record<string, unknown>;
}

function isPrismaKnownError(err: unknown): err is PrismaKnownError {
  return (
    typeof err === 'object' &&
    err !== null &&
    'name' in err &&
    (err as { name: unknown }).name === 'PrismaClientKnownRequestError' &&
    'code' in err &&
    typeof (err as { code: unknown }).code === 'string'
  );
}

/**
 * Traducción de códigos de error de Prisma a mensajes humanos en español
 * y códigos HTTP semánticos.
 *
 * Referencia: https://www.prisma.io/docs/orm/reference/error-reference
 */
export function prismaErrorToHuman(err: PrismaKnownError): {
  statusCode: number;
  message: string;
} {
  switch (err.code) {
    case 'P2002': {
      const target = (err.meta?.target as string[] | undefined)?.join(', ');
      const detail = target ? ` (${target})` : '';
      return {
        statusCode: 409,
        message: `Ya existe un registro con esos datos${detail}. Verifica que el NIF, código o nombre no esté duplicado.`,
      };
    }
    case 'P2003':
      return {
        statusCode: 409,
        message:
          'No se puede realizar la operación: hay datos relacionados que dependen de este registro.',
      };
    case 'P2025':
      return {
        statusCode: 404,
        message: 'El registro no existe o ya fue eliminado.',
      };
    case 'P2034':
      return {
        statusCode: 503,
        message: 'Operación cancelada por un conflicto temporal. Inténtalo de nuevo.',
      };
    default:
      return {
        statusCode: 400,
        message:
          'Ha ocurrido un error en la base de datos. Si persiste, contacta soporte indicando lo que estabas haciendo.',
      };
  }
}

/**
 * Genera una referencia corta para correlación entre el error que ve el
 * usuario y la entrada en los logs del servidor. Útil para soporte.
 */
function newErrorRef(): string {
  return `err-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  // 1) Errores de dominio: mensaje ya humano, código ya elegido.
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  // 2) Errores conocidos de Prisma → traducción humana.
  if (isPrismaKnownError(err)) {
    const { statusCode, message } = prismaErrorToHuman(err);
    res.status(statusCode).json({ error: message });
    return;
  }

  // 3) Cualquier otra cosa: 500 con referencia para soporte.
  //    NUNCA exponemos el mensaje crudo (puede filtrar info sensible).
  const ref = newErrorRef();
  // eslint-disable-next-line no-console
  console.error(`[${ref}]`, err);
  res.status(500).json({
    error: `Ha ocurrido un error inesperado. Referencia: ${ref}. Si persiste, contacta soporte con esta referencia.`,
    ref,
  });
}
