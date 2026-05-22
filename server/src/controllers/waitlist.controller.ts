// ============================================================================
// waitlist.controller.ts — Captura de emails desde /pricing antes de Stripe
// ============================================================================
// Diego: "captura emails desde CTAs hasta que Stripe esté listo". Mientras
// no haya pasarela de pago real, los usuarios interesados en Pro/Max dejan
// su email aquí y los contactamos cuando Stripe esté activo.
//
// Endpoint público (no requiere auth — el usuario aún no se ha registrado).
// Rate-limited para evitar abuso. Tabla `waitlist_subscriptions` permite un
// email por plan (puede apuntarse a Essential y a Pro si quiere comparar).
// ============================================================================

import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { buildWaitlistWelcomeEmail, sendEmail } from '../services/transactionalEmail.js';

const ALLOWED_PLANS = ['essential', 'pro', 'max'] as const;
const ALLOWED_CYCLES = ['monthly', 'annual'] as const;

const subscribeSchema = z.object({
  email: z.string().email('El email no parece válido').max(255),
  plan: z.enum(ALLOWED_PLANS),
  cycle: z.enum(ALLOWED_CYCLES).optional(),
  source: z.string().max(120).optional(),
  notes: z.string().max(400).optional(),
});

export async function postSubscribe(req: Request, res: Response) {
  const parsed = subscribeSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.issues[0]?.message ?? 'Datos inválidos');
  }
  const { email, plan, cycle, source, notes } = parsed.data;
  const normalizedEmail = email.toLowerCase().trim();

  // Si ya está apuntado al mismo plan, no es un error — confirmamos sin tocar
  // nada. Adriana: "no quiero ver 'ya estás apuntado' como si hubiera fallado".
  try {
    await prisma.waitlistSubscription.create({
      data: {
        email: normalizedEmail,
        plan,
        cycle: cycle ?? null,
        source: source ?? null,
        notes: notes ?? null,
      },
    });

    // Fire-and-forget: el email de bienvenida no bloquea la respuesta al
    // usuario. Si falla, queda en logs pero el flujo principal va adelante.
    const built = buildWaitlistWelcomeEmail({ email: normalizedEmail, plan, cycle });
    void sendEmail({ to: normalizedEmail, ...built });

    res.status(201).json({
      success: true,
      message: `Te avisaremos en cuanto el plan ${planLabel(plan)} esté disponible. Te he mandado un correo de confirmación.`,
    });
  } catch (e: unknown) {
    // Prisma P2002 = unique constraint (email+plan ya existe). Lo tratamos
    // como éxito silencioso para no asustar al usuario.
    if (isPrismaUniqueViolation(e)) {
      res.json({
        success: true,
        message: `Ya estás en la lista del plan ${planLabel(plan)}. Te avisaremos.`,
      });
      return;
    }
    throw e;
  }
}

function planLabel(p: (typeof ALLOWED_PLANS)[number]): string {
  if (p === 'essential') return 'Essential';
  if (p === 'pro') return 'Pro';
  return 'Max';
}

function isPrismaUniqueViolation(e: unknown): boolean {
  return (
    typeof e === 'object' && e !== null && 'code' in e && (e as { code: unknown }).code === 'P2002'
  );
}
