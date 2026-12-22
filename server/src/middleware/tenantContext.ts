import { Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma.js';

export interface TenantContext {
  id: string;
  plan: string;
}

declare global {
  namespace Express {
    interface Request {
      tenant?: TenantContext;
    }
  }
}

/** Carga el id y el plan de la empresa del usuario autenticado en `req.tenant`.
 *  Va siempre después de requireAuth. */
export async function loadTenant(req: Request, _res: Response, next: NextFunction) {
  const tenantId = req.user?.tenantId;
  if (tenantId) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, plan: true },
    });
    if (tenant) req.tenant = tenant;
  }
  next();
}
