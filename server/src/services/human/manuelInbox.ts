// ============================================================================
// manuelInbox.ts — "Manuel responde personal" durante los primeros 1.000 users
// ============================================================================
// PLAN_UNICIDAD Ola U12.1 — "tío" idea: cuando un usuario marca "no entiendo
// esto" en cualquier pantalla, Manuel recibe email personal con el contexto.
// Manuel responde con video Loom en 24h. Marca personal hasta 1.000 users.
//
// Función pura: dado un evento de "ayuda" del usuario, produce el email
// estructurado para Manuel + plantilla de respuesta sugerida.
// ============================================================================

export interface HelpRequest {
  /** ID del tenant */
  tenantId: string;
  /** Nombre del usuario que pide ayuda */
  userName: string;
  /** Email del usuario */
  userEmail: string;
  /** Pantalla / contexto donde pidió ayuda */
  contextPath: string;
  /** Descripción libre del problema (puede estar vacía) */
  userMessage: string;
  /** Timestamp de la petición */
  requestedAt: Date;
  /** Datos breves del contexto que puedan ayudar a Manuel */
  contextData?: Record<string, unknown>;
  /** Si el usuario adjuntó captura de pantalla (URL) */
  screenshotUrl?: string;
}

export interface ManuelEmailBundle {
  /** Asunto del email a Manuel */
  subject: string;
  /** Body del email a Manuel */
  bodyHtml: string;
  /** Plantilla de respuesta automática al usuario */
  userAutoReplyHtml: string;
  /** Asunto de la respuesta al usuario */
  userAutoReplySubject: string;
  /** Si es escalación urgente (usuario VIP, problema bloqueante) */
  isUrgent: boolean;
}

const URGENT_PATHS = ['/facturas/nueva', '/tax-summary', '/verifactu'];
const URGENT_KEYWORDS = ['error', 'no funciona', 'no me deja', 'urgente', 'multa', 'inspección'];

function classifyUrgency(req: HelpRequest): boolean {
  if (URGENT_PATHS.some((p) => req.contextPath.startsWith(p))) return true;
  const lower = req.userMessage.toLowerCase();
  return URGENT_KEYWORDS.some((k) => lower.includes(k));
}

export function buildManuelInboxEmail(req: HelpRequest): ManuelEmailBundle {
  const isUrgent = classifyUrgency(req);
  const urgentLabel = isUrgent ? '🔴 URGENTE — ' : '';

  const subject = `${urgentLabel}Ayuda Gainora: ${req.userName} en ${req.contextPath}`;

  const bodyHtml = `<!DOCTYPE html>
<html lang="es">
<body style="font-family: -apple-system, system-ui, sans-serif; line-height: 1.5; color: #222; max-width: 640px; padding: 20px;">
  <h2 style="color: ${isUrgent ? '#dc2626' : '#1f4ed8'};">${urgentLabel}Petición de ayuda</h2>
  <p><strong>Usuario:</strong> ${escapeHtml(req.userName)} (${escapeHtml(req.userEmail)})</p>
  <p><strong>Tenant:</strong> ${escapeHtml(req.tenantId)}</p>
  <p><strong>Pantalla:</strong> <code>${escapeHtml(req.contextPath)}</code></p>
  <p><strong>Solicitado:</strong> ${req.requestedAt.toISOString()}</p>

  ${
    req.userMessage
      ? `<h3>El usuario escribe:</h3>
  <blockquote style="border-left: 3px solid #1f4ed8; padding-left: 16px; color: #444; font-style: italic;">${escapeHtml(req.userMessage)}</blockquote>`
      : '<p><em>El usuario no escribió mensaje, sólo pulsó "no entiendo esto".</em></p>'
  }

  ${
    req.screenshotUrl
      ? `<p><strong>Captura:</strong> <a href="${escapeHtml(req.screenshotUrl)}">ver imagen</a></p>`
      : ''
  }

  ${
    req.contextData
      ? `<h3>Contexto técnico:</h3>
  <pre style="background:#f5f5f5; padding:12px; border-radius:4px; font-size:12px;">${escapeHtml(
    JSON.stringify(req.contextData, null, 2),
  )}</pre>`
      : ''
  }

  <hr style="margin: 32px 0; border: none; border-top: 1px solid #ddd;">

  <h3>Acciones rápidas para Manuel:</h3>
  <ol>
    <li>Mira la pantalla del usuario (link arriba).</li>
    <li>Graba un Loom de 60s explicando.</li>
    <li>Responde al email del usuario (<a href="mailto:${escapeHtml(req.userEmail)}">${escapeHtml(req.userEmail)}</a>) pegando el link de Loom.</li>
    <li>SLA: ${isUrgent ? '4 horas' : '24 horas'}.</li>
  </ol>

  <p style="color:#888; font-size:12px;">Generado por Gainora — sistema "Manuel responde personal"</p>
</body>
</html>`;

  const userAutoReplySubject = `Hemos recibido tu petición de ayuda — te respondo en ${
    isUrgent ? '4h' : '24h'
  }`;

  const userAutoReplyHtml = `<!DOCTYPE html>
<html lang="es">
<body style="font-family: -apple-system, system-ui, sans-serif; line-height: 1.5; color: #222; max-width: 560px; padding: 20px;">
  <p>Hola${req.userName ? `, ${escapeHtml(req.userName)}` : ''},</p>

  <p>Soy Manuel, el fundador de Gainora. He recibido tu petición de ayuda${
    req.userMessage ? ` sobre <em>"${escapeHtml(req.userMessage.slice(0, 100))}..."</em>` : ''
  }.</p>

  <p>${
    isUrgent
      ? 'Como parece urgente, te respondo en las próximas <strong>4 horas</strong> con un Loom corto (vídeo) explicando o resolviendo.'
      : 'Te respondo en menos de <strong>24 horas</strong> con un Loom corto (vídeo) explicando o resolviendo.'
  }</p>

  <p>Mientras tanto, si descubres una pista o avance, responde directamente a este email — me llega a mí en persona, sin filtros.</p>

  <p>Un saludo,<br><strong>Manuel</strong> — Gainora</p>

  <hr style="margin-top: 32px; border: none; border-top: 1px solid #e5e5e5;">
  <p style="color:#999; font-size:12px;">Este sistema está activo durante los primeros 1.000 usuarios. Cada petición la veo yo personalmente.</p>
</body>
</html>`;

  return {
    subject,
    bodyHtml,
    userAutoReplyHtml,
    userAutoReplySubject,
    isUrgent,
  };
}

function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}
