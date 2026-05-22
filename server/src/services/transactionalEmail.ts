// ============================================================================
// transactionalEmail.ts — Cliente Resend para emails transaccionales
// ============================================================================
// Wrapper minimalista sobre la REST API de Resend. Cada email tiene su
// builder puro (testeable sin red) y se envía via sendEmail.
// Si RESEND_API_KEY no está en env, sendEmail devuelve false silenciosamente
// para no romper el flujo principal. Marcus aprobado.
// ============================================================================

import { env } from '../config/env.js';

export interface BuiltEmail {
  subject: string;
  html: string;
  text: string;
}

// ---------------------------------------------------------------------------
// Helper de escape HTML (defensa básica contra inyección desde user input)
// ---------------------------------------------------------------------------

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ---------------------------------------------------------------------------
// Waitlist welcome email
// ---------------------------------------------------------------------------

export interface WaitlistEmailInput {
  email: string;
  plan: 'essential' | 'pro' | 'max';
  cycle?: 'monthly' | 'annual' | null;
}

const PLAN_LABEL: Record<WaitlistEmailInput['plan'], string> = {
  essential: 'Essential',
  pro: 'Pro',
  max: 'Max',
};
const PLAN_PRICE: Record<WaitlistEmailInput['plan'], string> = {
  essential: '9,90€/mes',
  pro: '19,90€/mes',
  max: '49,90€/mes',
};

export function buildWaitlistWelcomeEmail(input: WaitlistEmailInput): BuiltEmail {
  const planName = PLAN_LABEL[input.plan];
  const price = PLAN_PRICE[input.plan];

  const subject = `Estás en la lista del plan ${planName} de Gainora`;
  const html = `<!doctype html>
<html lang="es">
<body style="font-family:-apple-system,BlinkMacSystemFont,sans-serif;line-height:1.6;color:#1d1d1f;max-width:560px;margin:0 auto;padding:32px 20px;">
  <h1 style="font-size:22px;font-weight:700;margin:0 0 12px;">Te he apuntado al plan ${planName}</h1>
  <p>Acabas de apuntarte a la lista de espera del plan <strong>${planName} (${price})</strong>.
  Cuando el cobro esté activo, te avisamos. Sin spam.</p>
  <p style="color:#86868b;font-size:11.5px;margin-top:24px;">Cancelas con un click cuando llegue el aviso.</p>
</body></html>`;
  const text = `Te he apuntado al plan ${planName}

Acabas de apuntarte a la lista de espera del plan ${planName} (${price}).
Cuando el cobro esté activo, te avisamos.

Cancelas con un click cuando llegue el aviso.`;
  return { subject, html, text };
}

// ---------------------------------------------------------------------------
// Asesor invitation email
// ---------------------------------------------------------------------------

export interface AsesorInvitationEmailInput {
  invitedEmail: string;
  asesorName: string;
  asesorEmail: string;
  acceptUrl: string;
  expiresAt: Date;
  inviteMessage?: string | null;
}

export function buildAsesorInvitationEmail(input: AsesorInvitationEmailInput): BuiltEmail {
  const asesorNameSafe = escapeHtml(input.asesorName);
  const asesorEmailSafe = escapeHtml(input.asesorEmail);
  const acceptUrlSafe = escapeHtml(input.acceptUrl);
  const messageSafe = input.inviteMessage ? escapeHtml(input.inviteMessage) : null;

  const expiresFormatted = input.expiresAt.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const subject = `${input.asesorName} quiere ser tu asesor en Gainora`;

  const html = `<!doctype html>
<html lang="es">
<body style="font-family:-apple-system,BlinkMacSystemFont,sans-serif;line-height:1.6;color:#1d1d1f;max-width:560px;margin:0 auto;padding:32px 20px;">
  <h1 style="font-size:22px;font-weight:700;letter-spacing:-0.02em;margin:0 0 12px;">
    ${asesorNameSafe} quiere ser tu asesor
  </h1>
  <p style="font-size:14.5px;margin:0 0 14px;">
    <strong>${asesorNameSafe}</strong> (${asesorEmailSafe}) te invita a darle acceso a tu cuenta de
    Gainora para llevarte la gestión fiscal: ver tus facturas, preparar tus 303 y 130, ayudarte con
    el cierre del trimestre.
  </p>
  ${
    messageSafe
      ? `<div style="background:#f5f5f7;border-radius:12px;padding:14px 16px;margin:18px 0;border-left:3px solid #0A84FF;font-style:italic;">
    ${messageSafe}
  </div>`
      : ''
  }
  <p style="margin:18px 0;">
    <a href="${acceptUrlSafe}" style="display:inline-block;background:#0A84FF;color:white;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:600;font-size:14.5px;">
      Aceptar invitación
    </a>
  </p>
  <p style="font-size:13px;color:#6e6e73;margin:14px 0;">
    O copia este enlace: <a href="${acceptUrlSafe}" style="color:#0A84FF;word-break:break-all;">${acceptUrlSafe}</a>
  </p>
  <p style="font-size:13px;color:#6e6e73;">
    La invitación caduca el <strong>${expiresFormatted}</strong>. Si no esperabas este correo,
    puedes ignorarlo — sin tu confirmación el asesor no tendrá acceso. Si lo aceptas, podrás
    revocar el acceso en cualquier momento desde Ajustes (un click, sin llamar a nadie).
  </p>
  <p style="font-size:12.5px;color:#86868b;margin-top:24px;border-top:1px solid #e5e5ea;padding-top:14px;">
    ¿No esperabas este correo? No hagas nada. Si crees que alguien está intentando suplantar a tu
    asesor real, contesta a este email y lo investigamos.
  </p>
</body></html>`;

  const text = `${input.asesorName} quiere ser tu asesor en Gainora

${input.asesorName} (${input.asesorEmail}) te invita a darle acceso a tu cuenta de
Gainora para llevarte la gestión fiscal: ver tus facturas, preparar tus 303 y 130,
ayudarte con el cierre del trimestre.

${input.inviteMessage ? `Mensaje del asesor:\n  "${input.inviteMessage}"\n\n` : ''}Para aceptar, abre este enlace:
${input.acceptUrl}

La invitación caduca el ${expiresFormatted}. Si no esperabas este correo, puedes
ignorarlo — sin tu confirmación el asesor no tendrá acceso. Si lo aceptas, podrás
revocar el acceso en cualquier momento desde Ajustes (un click).

¿No esperabas este correo? No hagas nada. Si crees que alguien está intentando
suplantar a tu asesor real, contesta a este email y lo investigamos.`;

  return { subject, html, text };
}

// ---------------------------------------------------------------------------
// sendEmail — wrapper de la REST API de Resend
// ---------------------------------------------------------------------------

export async function sendEmail(args: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<boolean> {
  const apiKey = env.RESEND_API_KEY;
  if (!apiKey) {
    // En dev sin clave, no es error — silenciamos.
    return false;
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.RESEND_FROM,
        to: [args.to],
        subject: args.subject,
        html: args.html,
        text: args.text,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      console.error(`[transactionalEmail] Resend ${res.status}: ${body.slice(0, 200)}`);
      return false;
    }
    return true;
  } catch (e: unknown) {
    console.error('[transactionalEmail] fetch failed:', e);
    return false;
  }
}
