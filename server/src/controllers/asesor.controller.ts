// ============================================================================
// asesor.controller.ts — Modo asesor B2B2C primera capa
// ============================================================================
// Endpoints:
//   POST   /v1/asesor/invitations          — el ASESOR invita a un cliente
//   POST   /v1/asesor/invitations/:token/accept — el cliente acepta
//   GET    /v1/asesor/clients              — el ASESOR lista sus accesos activos
//   DELETE /v1/asesor/access/:accessId     — el OWNER del tenant revoca
//
// Sin email automático todavía (la URL se devuelve en la respuesta; el
// asesor la copia y la manda manualmente). Email automático vía Resend
// en la próxima iteración.
// ============================================================================

import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import type { JwtPayload } from '../middleware/auth.js';
import {
  generateInviteToken,
  inviteExpiresAt,
  checkInvitation,
  type AccessibleTenantSummary,
} from '../services/asesorAccess.js';
import { buildAsesorInvitationEmail, sendEmail } from '../services/transactionalEmail.js';

// ---------------------------------------------------------------------------
// POST /v1/asesor/invitations
// ---------------------------------------------------------------------------

const invitationSchema = z.object({
  invitedEmail: z.string().email().max(255),
  inviteMessage: z.string().max(500).optional(),
});

export async function postInvitation(req: Request, res: Response) {
  const user = req.user!;
  if (user.role !== 'ASESOR') {
    throw new AppError(403, 'Sólo usuarios con rol ASESOR pueden invitar.');
  }
  const parsed = invitationSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.issues[0]?.message ?? 'Datos inválidos');
  }
  const { invitedEmail, inviteMessage } = parsed.data;

  const token = generateInviteToken();
  const expiresAt = inviteExpiresAt();
  const normalizedEmail = invitedEmail.toLowerCase().trim();
  await prisma.asesorInvitation.create({
    data: {
      token,
      asesorUserId: user.userId,
      invitedEmail: normalizedEmail,
      inviteMessage: inviteMessage ?? null,
      expiresAt,
    },
  });

  const acceptUrl = `${env.CLIENT_URL}/accept-asesor-invite?token=${token}`;

  // Fire-and-forget: enviamos el email pero NO bloqueamos la respuesta.
  // Si Resend falla o no hay clave, el asesor todavía puede copiar la URL.
  const asesorRecord = await prisma.user.findUnique({
    where: { id: user.userId },
    select: { fullName: true, email: true },
  });
  if (asesorRecord) {
    const built = buildAsesorInvitationEmail({
      invitedEmail: normalizedEmail,
      asesorName: asesorRecord.fullName,
      asesorEmail: asesorRecord.email,
      acceptUrl,
      expiresAt,
      inviteMessage: inviteMessage ?? null,
    });
    void sendEmail({ to: normalizedEmail, ...built });
  }

  res.status(201).json({
    success: true,
    acceptUrl,
    expiresAt: expiresAt.toISOString(),
    message:
      'Invitación creada. Le he enviado un email al cliente con el enlace de aceptación. Si Resend no está configurado en este servidor, copia la URL de arriba y pásasela tú.',
  });
}

// ---------------------------------------------------------------------------
// POST /v1/asesor/invitations/:token/accept
// ---------------------------------------------------------------------------

export async function postAcceptInvitation(req: Request, res: Response) {
  const user = req.user!;
  const token = String(req.params.token ?? '');
  if (!token || token.length < 32) {
    throw new AppError(400, 'Token inválido.');
  }

  // El usuario que acepta tiene que ser OWNER del tenant que el asesor va
  // a gestionar — y su email debe coincidir con el de la invitación.
  if (user.role !== 'OWNER') {
    throw new AppError(403, 'Sólo el OWNER del tenant puede aceptar la invitación de un asesor.');
  }
  const acceptingUser = await prisma.user.findUnique({
    where: { id: user.userId },
    select: { email: true, tenantId: true },
  });
  if (!acceptingUser) throw new AppError(404, 'Usuario no encontrado');

  const invitation = await prisma.asesorInvitation.findUnique({ where: { token } });
  const check = checkInvitation(invitation, acceptingUser.email);
  if (!check.ok) {
    const msg = errorMessageForReason(check.reason);
    throw new AppError(check.reason === 'NOT_FOUND' ? 404 : 400, msg);
  }

  // Atomic: marca la invitación como aceptada + crea acceso.
  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.asesorInvitation.update({
      where: { token },
      data: { acceptedAt: new Date() },
    });
    const access = await tx.asesorTenantAccess.upsert({
      where: {
        asesorUserId_tenantId: {
          asesorUserId: updated.asesorUserId,
          tenantId: acceptingUser.tenantId,
        },
      },
      update: {
        revokedAt: null,
        acceptedAt: new Date(),
        grantedBy: user.userId,
      },
      create: {
        asesorUserId: updated.asesorUserId,
        tenantId: acceptingUser.tenantId,
        grantedBy: user.userId,
        acceptedAt: new Date(),
      },
    });
    return access;
  });

  res.json({
    success: true,
    accessId: result.id,
    message: 'Acceso concedido al asesor. Puedes revocarlo cuando quieras desde Ajustes.',
  });
}

// ---------------------------------------------------------------------------
// GET /v1/asesor/clients
// ---------------------------------------------------------------------------

export async function getAccessibleClients(req: Request, res: Response) {
  const user = req.user!;
  if (user.role !== 'ASESOR') {
    throw new AppError(403, 'Sólo usuarios con rol ASESOR pueden listar clientes.');
  }
  const accesses = await prisma.asesorTenantAccess.findMany({
    where: { asesorUserId: user.userId, revokedAt: null },
    orderBy: { createdAt: 'desc' },
  });
  if (accesses.length === 0) {
    res.json({ clients: [] });
    return;
  }
  const tenantIds = accesses.map((a) => a.tenantId);
  const tenants = await prisma.tenant.findMany({
    where: { id: { in: tenantIds } },
    select: { id: true, name: true, slug: true },
  });
  const tenantMap = new Map(tenants.map((t) => [t.id, t]));
  const clients: AccessibleTenantSummary[] = accesses
    .map((a) => {
      const tenant = tenantMap.get(a.tenantId);
      if (!tenant) return null;
      return {
        tenantId: tenant.id,
        tenantName: tenant.name,
        tenantSlug: tenant.slug,
        acceptedAt: a.acceptedAt ? a.acceptedAt.toISOString() : null,
        isPending: a.acceptedAt === null,
        permissions: a.permissions,
      };
    })
    .filter((c): c is AccessibleTenantSummary => c !== null);
  res.json({ clients });
}

// ---------------------------------------------------------------------------
// DELETE /v1/asesor/access/:accessId
// ---------------------------------------------------------------------------

export async function deleteAccess(req: Request, res: Response) {
  const user = req.user!;
  if (user.role !== 'OWNER') {
    throw new AppError(403, 'Sólo el OWNER del tenant puede revocar accesos de asesor.');
  }
  const accessId = String(req.params.accessId ?? '');
  if (!accessId) throw new AppError(400, 'accessId requerido.');

  const access = await prisma.asesorTenantAccess.findUnique({ where: { id: accessId } });
  if (!access) throw new AppError(404, 'Acceso no encontrado.');
  if (access.tenantId !== user.tenantId) {
    throw new AppError(403, 'Sólo puedes revocar accesos de TU tenant.');
  }
  if (access.revokedAt !== null) {
    res.json({ success: true, message: 'El acceso ya estaba revocado.' });
    return;
  }
  await prisma.asesorTenantAccess.update({
    where: { id: accessId },
    data: { revokedAt: new Date() },
  });
  res.json({ success: true, message: 'Acceso revocado.' });
}

// ---------------------------------------------------------------------------
// POST /v1/asesor/switch-tenant
// ---------------------------------------------------------------------------
// El ASESOR cambia el tenant activo (ve los datos del cliente en lugar de
// los suyos). Genera un NUEVO JWT con tenantId del cliente + flag
// actingAsAsesor + originalTenantId del asesor. El frontend lo guarda y
// pasa a usarlo en lugar del JWT propio del asesor.
//
// Body: { tenantId } o { tenantId: null } para volver al propio del asesor.

const switchSchema = z.object({
  tenantId: z.string().uuid().nullable(),
});

export async function postSwitchTenant(req: Request, res: Response) {
  const user = req.user!;
  if (user.role !== 'ASESOR') {
    throw new AppError(403, 'Sólo usuarios con rol ASESOR pueden cambiar de tenant.');
  }
  const parsed = switchSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, 'tenantId inválido.');
  }
  const { tenantId } = parsed.data;

  // Si tenantId es null → volver al tenant propio del asesor.
  if (tenantId === null) {
    const originalTenantId = user.originalTenantId ?? user.tenantId;
    const newPayload: JwtPayload = {
      userId: user.userId,
      tenantId: originalTenantId,
      role: 'ASESOR',
    };
    const token = signAccessToken(newPayload);
    res.json({
      success: true,
      accessToken: token,
      tenantId: originalTenantId,
      actingAsAsesor: false,
      message: 'Volviste a tu cuenta de asesor.',
    });
    return;
  }

  // Verificar que el asesor TIENE acceso a ese tenant.
  const access = await prisma.asesorTenantAccess.findFirst({
    where: {
      asesorUserId: user.userId,
      tenantId,
      acceptedAt: { not: null },
      revokedAt: null,
    },
  });
  if (!access) {
    throw new AppError(
      403,
      'No tienes acceso a ese tenant. Pide al cliente que acepte tu invitación.',
    );
  }
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true, name: true, slug: true },
  });
  if (!tenant) throw new AppError(404, 'Tenant no encontrado.');

  // Reemitir JWT con tenantId del cliente. Conservamos role='ASESOR' y
  // marcamos actingAsAsesor + originalTenantId del asesor para auditoría
  // y para poder volver atrás sin re-login.
  const originalTenantId = user.originalTenantId ?? user.tenantId;
  const newPayload: JwtPayload = {
    userId: user.userId,
    tenantId: tenant.id,
    role: 'ASESOR',
    actingAsAsesor: true,
    originalTenantId,
  };
  const token = signAccessToken(newPayload);

  res.json({
    success: true,
    accessToken: token,
    tenantId: tenant.id,
    tenantName: tenant.name,
    tenantSlug: tenant.slug,
    actingAsAsesor: true,
    message: `Estás viendo la cuenta de ${tenant.name}. Puedes volver a la tuya cuando quieras.`,
  });
}

function signAccessToken(payload: JwtPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function errorMessageForReason(reason: string): string {
  if (reason === 'NOT_FOUND') return 'La invitación no existe o ya ha sido procesada.';
  if (reason === 'EXPIRED')
    return 'La invitación ha caducado. Pide al asesor que te envíe una nueva.';
  if (reason === 'ALREADY_ACCEPTED') return 'Esta invitación ya fue aceptada anteriormente.';
  if (reason === 'EMAIL_MISMATCH')
    return 'El email del invitado no coincide con tu cuenta. Pide al asesor que envíe a tu email registrado.';
  return 'No se pudo procesar la invitación.';
}
