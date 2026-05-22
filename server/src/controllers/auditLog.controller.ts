// ============================================================================
// auditLog.controller.ts — Endpoint para que el OWNER vea su audit log
// ============================================================================
// V1.3 completa: el OWNER del tenant ve la actividad reciente (writes) de
// su propia cuenta. Útil para auditar al equipo cuando hay varios usuarios,
// o para que el OWNER reconstruya un incidente.
//
// Permisos:
//   - OWNER: ve sólo el audit log de SU tenant.
//   - SUPERADMIN: si entra al endpoint, ve todos los tenants (es staff).
//   - Resto de roles: 403.
// ============================================================================

import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().uuid().optional(),
  /** Filtra por método HTTP: POST/PATCH/PUT/DELETE. */
  method: z.enum(['POST', 'PATCH', 'PUT', 'DELETE']).optional(),
  /** Filtra por usuario concreto. */
  userId: z.string().uuid().optional(),
  /** Sólo errores (statusCode >= 400). */
  onlyErrors: z.coerce.boolean().optional(),
});

export async function getAuditLog(req: Request, res: Response) {
  const { role, tenantId } = req.user!;
  if (role !== 'OWNER' && role !== 'SUPERADMIN') {
    throw new AppError(403, 'Sólo el OWNER del tenant puede ver el registro de actividad.');
  }

  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) {
    throw new AppError(400, 'Parámetros de filtro inválidos.');
  }
  const { limit, cursor, method, userId, onlyErrors } = parsed.data;

  const where: Record<string, unknown> = {};
  // SUPERADMIN ve todo; OWNER sólo su tenant.
  if (role === 'OWNER') {
    where.tenantId = tenantId;
  }
  if (method) where.method = method;
  if (userId) where.userId = userId;
  if (onlyErrors) where.statusCode = { gte: 400 };

  const items = await prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: limit + 1, // +1 para saber si hay siguiente página
    ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    select: {
      id: true,
      tenantId: role === 'SUPERADMIN' ? true : false,
      userId: true,
      method: true,
      path: true,
      statusCode: true,
      durationMs: true,
      ip: true,
      resourceId: true,
      errorMessage: true,
      createdAt: true,
    },
  });

  const hasMore = items.length > limit;
  const page = hasMore ? items.slice(0, limit) : items;
  const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;

  // Enriquecer con nombre del usuario (sin exponer email u otros datos PII).
  const userIds = [...new Set(page.map((p) => p.userId).filter((u): u is string => !!u))];
  const users = userIds.length
    ? await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, fullName: true },
      })
    : [];
  const userMap = new Map(users.map((u) => [u.id, u.fullName]));

  res.json({
    items: page.map((entry) => ({
      ...entry,
      userName: entry.userId ? (userMap.get(entry.userId) ?? null) : null,
    })),
    nextCursor,
    hasMore,
  });
}
