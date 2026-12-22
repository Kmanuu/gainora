import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma.js';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';
import type { JwtPayload } from './auth.js';

export const DEMO_EMAIL = 'demo@gainora.app';

/** Escrituras que dejarían la cuenta demo inservible para el siguiente visitante. */
export function isBlockedForDemo(method: string, path: string): boolean {
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return false;
  if (method === 'DELETE') return true;
  return /^\/(me|team|demo|billing|admin)(\/|$)/.test(path);
}

let demoUserId: string | null = null;

/** La cuenta demo es pública y compartida: se puede usar y crear datos, pero no
 *  borrar, cambiar la contraseña, tocar el equipo ni la suscripción. */
export async function demoGuard(req: Request, _res: Response, next: NextFunction) {
  if (!isBlockedForDemo(req.method, req.path)) return next();
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return next();

  let userId: string;
  try {
    userId = (jwt.verify(header.slice(7), env.JWT_SECRET) as JwtPayload).userId;
  } catch {
    return next(); // requireAuth ya responderá 401
  }

  if (!demoUserId) {
    const demo = await prisma.user.findFirst({
      where: { email: DEMO_EMAIL },
      select: { id: true },
    });
    demoUserId = demo?.id ?? null;
  }
  if (demoUserId && userId === demoUserId) {
    throw new AppError(
      403,
      'La cuenta demo es compartida: esta acción está desactivada. Crea tu propia empresa gratis para probarla.',
    );
  }
  next();
}
