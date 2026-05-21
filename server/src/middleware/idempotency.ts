// ============================================================================
// idempotency.ts — middleware para endpoints write críticos
// ============================================================================
// A0.2 del roadmap maestro. Marcus lo exige como P0: sin esto, un doble-click
// del usuario (o un reintento de red) crea dos facturas con dos números
// correlativos consecutivos. En sistemas fiscales es catastrófico.
//
// Uso:
//   router.post('/invoices', requireAuth, idempotency('invoice.create'), createInvoice);
//
// Comportamiento:
//   - Si el cliente NO envía header `Idempotency-Key`, el middleware deja
//     pasar la request normalmente (compat: clientes antiguos siguen funcionando
//     hasta que el frontend genere keys siempre).
//   - Si SÍ envía la key:
//       a) Busca en `idempotency_keys` por (tenantId, scope, key).
//       b) Si existe y no caducó: devuelve la respuesta original (mismo status
//          y body). El handler NO se ejecuta de nuevo.
//       c) Si no existe: ejecuta el handler, captura su respuesta y la persiste
//          con expiración +24h. Si el handler falla (status >=500), NO se
//          persiste — los errores transitorios deben poder reintentarse.
// ============================================================================

import type { Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma.js';

const TTL_HOURS = 24;
const MAX_KEY_LENGTH = 200;

export function idempotency(scope: string) {
  return async function idempotencyMiddleware(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const headerKey = req.header('Idempotency-Key');
    if (!headerKey) {
      // Sin key → comportamiento legacy. Se ejecuta normal.
      next();
      return;
    }
    if (headerKey.length > MAX_KEY_LENGTH) {
      res.status(400).json({
        error: { message: `Idempotency-Key demasiado larga (máx ${MAX_KEY_LENGTH} chars)` },
      });
      return;
    }
    const tenantId = req.user?.tenantId;
    if (!tenantId) {
      // requireAuth no se ejecutó antes — error de configuración.
      next(new Error('idempotency() debe ir DESPUÉS de requireAuth en la cadena'));
      return;
    }

    // Buscar registro previo
    try {
      const existing = await prisma.idempotencyKey.findUnique({
        where: { tenantId_scope_key: { tenantId, scope, key: headerKey } },
      });
      if (existing) {
        if (existing.expiresAt > new Date()) {
          // Devolver respuesta cacheada — handler NO se ejecuta.
          res.status(existing.statusCode).json(existing.responseBody);
          return;
        }
        // Caducado — borramos y dejamos que pase de nuevo
        await prisma.idempotencyKey.delete({ where: { id: existing.id } }).catch(() => {
          /* race condition: otro request ya lo borró, sin consecuencia */
        });
      }
    } catch (error) {
      // Si la DB falla al consultar, NO bloqueamos la operación — preferimos
      // procesar la request a romperla. Marcus aprueba el fallback graceful.
      next();
      return;
    }

    // Interceptamos res.json para capturar la respuesta del handler.
    const originalJson = res.json.bind(res);
    let captured = false;
    res.json = (body: unknown) => {
      if (!captured) {
        captured = true;
        const statusCode = res.statusCode;
        // Solo persistimos respuestas no-5xx. Errores transitorios deben
        // poder reintentarse.
        if (statusCode < 500) {
          const expiresAt = new Date(Date.now() + TTL_HOURS * 3600 * 1000);
          // No await: persistimos en background. Si falla, el usuario aún
          // ha recibido su respuesta correcta — el peor caso es que un
          // retry futuro vuelva a ejecutar (riesgo aceptable de race).
          prisma.idempotencyKey
            .create({
              data: {
                tenantId,
                scope,
                key: headerKey,
                statusCode,
                responseBody: body as object,
                expiresAt,
              },
            })
            .catch(() => {
              /* ignorar: el handler ya respondió al cliente */
            });
        }
      }
      return originalJson(body);
    };

    next();
  };
}
