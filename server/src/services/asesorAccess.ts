// ============================================================================
// asesorAccess.ts — Lógica pura del modo asesor B2B2C
// ============================================================================
// Helpers testeables sin Prisma para validar invitaciones, permisos y
// generación de tokens. La interacción con DB vive en el controller.
// ============================================================================

import { randomBytes } from 'node:crypto';

export const INVITATION_TTL_DAYS = 7;
export const TOKEN_LENGTH_BYTES = 32; // 64 chars hex

export function generateInviteToken(): string {
  return randomBytes(TOKEN_LENGTH_BYTES).toString('hex');
}

export function inviteExpiresAt(now: Date = new Date()): Date {
  return new Date(now.getTime() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export interface InvitationInput {
  token: string;
  expiresAt: Date;
  acceptedAt: Date | null;
  invitedEmail: string;
}

export type InvitationCheckResult =
  | { ok: true }
  | { ok: false; reason: 'EXPIRED' | 'ALREADY_ACCEPTED' | 'EMAIL_MISMATCH' | 'NOT_FOUND' };

export function checkInvitation(
  invitation: InvitationInput | null,
  acceptingUserEmail: string,
  now: Date = new Date(),
): InvitationCheckResult {
  if (!invitation) return { ok: false, reason: 'NOT_FOUND' };
  if (invitation.acceptedAt !== null) return { ok: false, reason: 'ALREADY_ACCEPTED' };
  if (invitation.expiresAt < now) return { ok: false, reason: 'EXPIRED' };
  // Email del invitado debe coincidir con el del usuario que acepta — evita
  // que un asesor mande el link a una persona, y otra (con la URL) lo acepte.
  if (invitation.invitedEmail.toLowerCase().trim() !== acceptingUserEmail.toLowerCase().trim()) {
    return { ok: false, reason: 'EMAIL_MISMATCH' };
  }
  return { ok: true };
}

// Permisos por defecto cuando el asesor accede a un tenant cliente.
// Lista permite extensión sin tocar enum. Vista por defecto: ADMIN-light
// (NO puede borrar el tenant ni añadir/quitar OWNER, esos son del cliente).
export const DEFAULT_ASESOR_PERMISSIONS = [
  'client:read',
  'client:write',
  'invoice:read',
  'invoice:write',
  'project:read',
  'project:write',
  'contract:read',
  'contract:write',
  'time:read',
  'time:write',
  'cost:read',
  'cost:write',
  'tax:read',
  'tax:export',
  'dashboard:financials',
] as const;

export type AsesorPermission = (typeof DEFAULT_ASESOR_PERMISSIONS)[number];

export function asesorCan(permissions: readonly string[], required: AsesorPermission): boolean {
  if (permissions.length === 0) {
    // Vacío significa "permisos por defecto" (decisión de schema).
    return DEFAULT_ASESOR_PERMISSIONS.includes(required);
  }
  return permissions.includes(required) || permissions.includes('*');
}

// Tipos para el listado de tenants accesibles desde el frontend del asesor.
export interface AccessibleTenantSummary {
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  acceptedAt: string | null;
  isPending: boolean;
  permissions: string[];
}
