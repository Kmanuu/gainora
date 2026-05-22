// ============================================================================
// auditLog.ts — Middleware Express que registra writes en audit_logs (V1.3)
// ============================================================================
// Marcus: "cuando un cliente reclame, hay que poder demostrar qué pasó".
//
// Diseño:
//   - Sólo registra POST / PATCH / PUT / DELETE — los GET son ruido y caros
//     de loggear todos.
//   - Ruta normalizada: '/v1/clients/abc-uuid' → '/v1/clients/:id'. Permite
//     agregar y buscar por endpoint. El :id se conserva en resource_id.
//   - IP anonimizada en producción (truncada a /24 IPv4) — RGPD recomienda
//     no guardar IPs completas a menos que sea estrictamente necesario.
//   - El log se inserta async después de res.end() — no bloquea la respuesta.
//   - Si la inserción falla, lo loggeamos a stderr pero NO tumbamos al
//     usuario: el audit log es valioso pero no crítico.
// ============================================================================

import type { Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma.js';

const TRACKED_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

// Patrones que NO se loggean (ruidosos, no útiles auditoriamente).
const SKIPPED_PATHS = new Set([
  '/api/v1/ai/ask', // chat, no es operación de negocio
  '/api/v1/snap-expense', // ya se loggea el VarCost que se crea después
]);

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

export function normalizePath(rawPath: string): { path: string; resourceId: string | null } {
  // Strip query string.
  const path = rawPath.split('?')[0] ?? rawPath;
  // Reemplaza UUIDs por :id, captura el primero encontrado.
  let resourceId: string | null = null;
  const normalized = path.replace(UUID_RE, (match) => {
    if (resourceId === null) resourceId = match;
    return ':id';
  });
  return { path: normalized, resourceId };
}

export function anonymizeIp(ip: string | undefined): string | null {
  if (!ip) return null;
  // ::ffff:1.2.3.4 (IPv4 sobre IPv6) → 1.2.3.4
  const v4 = ip.replace(/^::ffff:/i, '');
  // IPv4: truncar último octeto.
  const m4 = v4.match(/^(\d+\.\d+\.\d+)\.\d+$/);
  if (m4) return `${m4[1]}.0`;
  // IPv6: truncar a /64 (primeros 4 grupos).
  if (v4.includes(':')) {
    const parts = v4.split(':');
    return parts.slice(0, 4).join(':') + '::';
  }
  return v4;
}

export function auditLogMiddleware(req: Request, res: Response, next: NextFunction) {
  if (!TRACKED_METHODS.has(req.method)) {
    next();
    return;
  }
  if (SKIPPED_PATHS.has(req.path)) {
    next();
    return;
  }

  const startedAt = Date.now();
  const { path, resourceId } = normalizePath(req.originalUrl || req.url);
  const ip = anonymizeIp(req.ip);
  const userAgent = (req.get('user-agent') ?? '').slice(0, 200) || null;

  // Capturamos error message si lo hay (errorHandler lo pondría en res.locals).
  res.on('finish', () => {
    const durationMs = Date.now() - startedAt;
    const errorMessage =
      res.statusCode >= 400
        ? typeof res.locals.errorMessage === 'string'
          ? res.locals.errorMessage.slice(0, 500)
          : `HTTP ${res.statusCode}`
        : null;

    // Insert async sin esperar — no bloquea la respuesta al cliente.
    prisma.auditLog
      .create({
        data: {
          tenantId: req.user?.tenantId ?? null,
          userId: req.user?.userId ?? null,
          method: req.method,
          path,
          statusCode: res.statusCode,
          durationMs,
          ip,
          userAgent,
          resourceId,
          errorMessage,
        },
      })
      .catch((err) => {
        // Audit log es importante pero no crítico — no tumbar la app si
        // Postgres se queja. Sólo log a stderr para que Sentry lo capture.
        console.error('[audit_log] failed to persist:', err);
      });
  });

  next();
}
