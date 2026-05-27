// ============================================================================
// emailTemplates.ts — Builders puros de templates HTML humanos
// ============================================================================
// PLAN_MARATON Ola 4.3 — Adriana exige que los emails de Gainora suenen como
// los escribiría una persona del equipo, no como un robot. Cero "Dear user",
// cero "Best regards", cero asuntos en mayúsculas.
//
// Patrón:
//   · Saludo según hora de Madrid (Buenos días/Buenas tardes/Buenas noches).
//   · 1-2 frases de contexto humano.
//   · Llamada a acción clara (1 botón principal, opcional secundario).
//   · Despedida cálida + firma "El equipo de Gainora".
//   · Footer minimal: link cancelar suscripción + dirección postal placeholder.
//
// Función PURA: no envía email, solo construye HTML + asunto.
// ============================================================================

export type Greeting = 'Buenos días' | 'Buenas tardes' | 'Buenas noches';

/**
 * Devuelve el saludo según la hora local de Madrid.
 * Inyectable para tests deterministas.
 */
export function greetingForHourMadrid(hour: number): Greeting {
  if (hour < 6 || hour >= 22) return 'Buenas noches';
  if (hour < 14) return 'Buenos días';
  return 'Buenas tardes';
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

export interface HumanEmailParts {
  /** Nombre del destinatario para personalizar saludo. Opcional. */
  recipientName?: string;
  /** Asunto del email (sin emoji ni mayúsculas). */
  subject: string;
  /** Para del saludo según hora — útil para forzar en tests. */
  greeting?: Greeting;
  /** Frase principal: lo que ha pasado. 1-2 frases máximo. */
  body: string;
  /** Llamada a acción: { text, url }. Opcional. */
  primaryCta?: { text: string; url: string };
  /** CTA secundario opcional, como link de texto. */
  secondaryCta?: { text: string; url: string };
  /** Frase final tranquilizadora opcional. */
  postscript?: string;
}

/**
 * Construye `{ subject, html }` con el template humano de Gainora.
 */
export function buildHumanEmail(parts: HumanEmailParts): {
  subject: string;
  html: string;
} {
  const greeting = parts.greeting ?? 'Hola';
  const name = parts.recipientName ? `, ${escapeHtml(parts.recipientName)}` : '';

  const primary = parts.primaryCta
    ? `<p style="margin-top: 24px;">
         <a href="${escapeHtml(parts.primaryCta.url)}"
            style="display:inline-block; background:#1f4ed8; color:#fff; padding:12px 20px; border-radius:6px; text-decoration:none; font-weight:600;">
           ${escapeHtml(parts.primaryCta.text)}
         </a>
       </p>`
    : '';

  const secondary = parts.secondaryCta
    ? `<p style="margin-top: 12px; font-size: 14px;">
         o <a href="${escapeHtml(parts.secondaryCta.url)}" style="color:#1f4ed8;">${escapeHtml(parts.secondaryCta.text)}</a>
       </p>`
    : '';

  const ps = parts.postscript
    ? `<p style="margin-top: 24px; color:#555; font-size: 14px;">${escapeHtml(parts.postscript)}</p>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="es">
<body style="font-family: -apple-system, system-ui, sans-serif; line-height: 1.5; color: #222; max-width: 560px; margin: 0 auto; padding: 24px;">
  <p style="margin: 0 0 16px;">${greeting}${name},</p>
  <p style="margin: 0;">${escapeHtml(parts.body)}</p>
  ${primary}
  ${secondary}
  ${ps}
  <p style="margin-top: 32px;">Un saludo,<br>El equipo de Gainora</p>
  <hr style="border:none; border-top:1px solid #e5e5e5; margin: 32px 0 16px;">
  <p style="color:#999; font-size:12px; margin:0;">
    Gainora — Control fiscal para autónomos en España.<br>
    Si no quieres recibir más estos avisos,
    <a href="https://gainora.app/preferencias" style="color:#999;">cambia tus preferencias</a>.
  </p>
</body>
</html>`;

  return { subject: parts.subject, html };
}

// ---------------------------------------------------------------------------
// Builders específicos por caso de uso — todos llaman a buildHumanEmail
// ---------------------------------------------------------------------------

export function buildWaitlistConfirmation(
  name: string,
  plan: string,
): {
  subject: string;
  html: string;
} {
  return buildHumanEmail({
    recipientName: name,
    subject: `Estás en la lista — plan ${plan}`,
    body: `Te acabamos de apuntar a la lista para acceder pronto al plan ${plan} de Gainora. Te avisaremos por aquí en cuanto podamos abrirte la cuenta — quedan días, no semanas.`,
    primaryCta: {
      text: 'Mientras tanto, prueba la demo',
      url: 'https://gainora.app/demo',
    },
    postscript:
      'Si tienes prisa o quieres hablar conmigo antes, responde directamente a este email — lo veo yo en persona.',
  });
}

export function buildAsesorInvitation(
  asesorName: string,
  clientName: string,
  invitationUrl: string,
): { subject: string; html: string } {
  return buildHumanEmail({
    recipientName: clientName,
    subject: `${asesorName} quiere gestionar tu fiscal desde Gainora`,
    body: `Tu asesor ${asesorName} te ha invitado a Gainora para llevar tu facturación y tus modelos AEAT con él/ella. Si aceptas, tendrá acceso de lectura/escritura sobre tus datos — siempre podrás revocarle el permiso luego.`,
    primaryCta: {
      text: 'Aceptar invitación',
      url: invitationUrl,
    },
    secondaryCta: {
      text: 'rechazar',
      url: `${invitationUrl}?action=reject`,
    },
    postscript: 'Si no esperabas esta invitación, ignórala — caduca en 7 días por sí sola.',
  });
}

export function buildPreVencimientoReminder(
  clientName: string,
  invoiceNumber: string,
  amount: string,
  daysToDeadline: number,
): { subject: string; html: string } {
  const when =
    daysToDeadline === 0
      ? 'vence HOY'
      : daysToDeadline === 1
        ? 'vence mañana'
        : `vence en ${daysToDeadline} días`;
  return buildHumanEmail({
    recipientName: clientName,
    subject: `Recordatorio — factura ${invoiceNumber} ${when}`,
    body: `Solo recordarte que la factura ${invoiceNumber} por ${amount}€ ${when}. Si ya está pagada, ignora este mensaje y disculpa la molestia — el sistema se actualiza cada noche.`,
    primaryCta: {
      text: 'Ver factura y pagar',
      url: `https://gainora.app/facturas/${invoiceNumber}`,
    },
    postscript:
      'Si tienes algún problema con esta factura, responde a este email y lo solucionamos juntos.',
  });
}

export function buildPasswordResetEmail(args: {
  fullName: string;
  resetUrl: string;
  expiryMinutes: number;
}): { subject: string; html: string } {
  return buildHumanEmail({
    recipientName: args.fullName,
    subject: 'Recupera el acceso a tu cuenta Gainora',
    body: `Hemos recibido una petición para restablecer la contraseña de tu cuenta. Si fuiste tú, pulsa el botón de abajo para elegir una nueva. Si no, ignora este email — tu contraseña actual sigue válida.`,
    primaryCta: {
      text: 'Cambiar contraseña',
      url: args.resetUrl,
    },
    postscript: `Este enlace caduca en ${args.expiryMinutes} minutos por seguridad.`,
  });
}

export function buildVerifactuRejection(
  ownerName: string,
  invoiceNumber: string,
  reason: string,
): { subject: string; html: string } {
  return buildHumanEmail({
    recipientName: ownerName,
    subject: `Acción necesaria — la AEAT ha rechazado la factura ${invoiceNumber}`,
    body: `La AEAT ha rechazado el envío Verifactu de tu factura ${invoiceNumber}. Motivo: "${reason}". No te preocupes — la factura no se ha perdido, solo necesita un retoque y la reenviamos.`,
    primaryCta: {
      text: 'Ver detalle y corregir',
      url: `https://gainora.app/facturas/${invoiceNumber}/verifactu`,
    },
    postscript:
      'Mientras esté en este estado, no la consideres oficial frente a Hacienda. Si necesitas ayuda para corregirla, responde aquí.',
  });
}
