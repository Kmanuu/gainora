// ============================================================================
// passwordReset.ts — Lógica pura del flujo "olvidé mi contraseña"
// ============================================================================
// Diseño:
//   - El token plano (32 bytes hex = 64 chars) se envía SOLO en el email.
//   - En BD guardamos sha256(token) → si la BD se filtra, los tokens no
//     valen. Mismo principio que GitHub/Vercel.
//   - expiresAt = +30 min. Si pasa, se invalida.
//   - usedAt: tokens consumidos no se pueden reutilizar.
//   - En `requestPasswordReset` SIEMPRE devolvemos 200 al usuario (incluso
//     si el email no existe) para no permitir enumerar usuarios.
// ============================================================================

import { randomBytes, createHash } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';

const TOKEN_BYTES = 32; // 64 chars hex
const EXPIRY_MINUTES = 30;

export interface ResetDeps {
  prisma: PrismaClient;
  /// Función inyectable para mandar email — abierta a Resend, SES, mock, etc.
  sendResetEmail: (args: {
    to: string;
    fullName: string;
    resetUrl: string;
    expiryMinutes: number;
  }) => Promise<void>;
  /// Base URL pública del cliente. El reset URL es `${appBaseUrl}/reset-password?token=...`.
  appBaseUrl: string;
  /// Inyectable para tests (controla Date.now / randomness).
  now?: () => Date;
  generateToken?: () => string;
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function defaultGenerateToken(): string {
  return randomBytes(TOKEN_BYTES).toString('hex');
}

export class ResetError extends Error {
  constructor(
    public readonly code: 'INVALID_TOKEN' | 'EXPIRED_TOKEN' | 'USED_TOKEN' | 'WEAK_PASSWORD',
    message: string,
  ) {
    super(message);
    this.name = 'ResetError';
  }
}

/// Crea un token (o no, si el email no existe — silencioso) y envía email.
/// SIEMPRE resuelve sin lanzar. El controlador siempre responde 200.
export async function requestPasswordReset(
  deps: ResetDeps,
  args: { email: string },
): Promise<{ sent: boolean }> {
  const now = (deps.now ?? (() => new Date()))();
  const generateToken = deps.generateToken ?? defaultGenerateToken;

  const user = await deps.prisma.user.findFirst({
    where: { email: args.email, isActive: true },
  });
  if (!user) {
    // No leak: responde 200 igual.
    return { sent: false };
  }

  const token = generateToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(now.getTime() + EXPIRY_MINUTES * 60 * 1000);

  await deps.prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
    },
  });

  const resetUrl = `${deps.appBaseUrl}/reset-password?token=${token}`;
  await deps.sendResetEmail({
    to: user.email,
    fullName: user.fullName,
    resetUrl,
    expiryMinutes: EXPIRY_MINUTES,
  });

  return { sent: true };
}

/// Verifica el token + cambia el password. Lanza ResetError con código.
export async function consumeResetToken(
  deps: Pick<ResetDeps, 'prisma' | 'now'>,
  args: { token: string; newPassword: string; hashPassword: (pw: string) => Promise<string> },
): Promise<{ userId: string }> {
  if (args.newPassword.length < 8) {
    throw new ResetError('WEAK_PASSWORD', 'La contraseña debe tener al menos 8 caracteres.');
  }
  const now = (deps.now ?? (() => new Date()))();
  const tokenHash = hashToken(args.token);

  const row = await deps.prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });
  if (!row) {
    throw new ResetError('INVALID_TOKEN', 'Este enlace de recuperación no es válido.');
  }
  if (row.usedAt) {
    throw new ResetError(
      'USED_TOKEN',
      'Este enlace ya se ha usado. Solicita uno nuevo desde "olvidé mi contraseña".',
    );
  }
  if (row.expiresAt.getTime() < now.getTime()) {
    throw new ResetError(
      'EXPIRED_TOKEN',
      'Este enlace ha caducado. Solicita uno nuevo desde "olvidé mi contraseña".',
    );
  }

  const passwordHash = await args.hashPassword(args.newPassword);
  await deps.prisma.$transaction([
    deps.prisma.user.update({
      where: { id: row.userId },
      data: { passwordHash },
    }),
    deps.prisma.passwordResetToken.update({
      where: { id: row.id },
      data: { usedAt: now },
    }),
    // Invalidar todos los demás tokens vivos del mismo user → un solo reset por flujo.
    deps.prisma.passwordResetToken.updateMany({
      where: { userId: row.userId, usedAt: null, id: { not: row.id } },
      data: { usedAt: now },
    }),
  ]);

  return { userId: row.userId };
}
