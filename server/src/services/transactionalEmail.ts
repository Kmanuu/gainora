// ============================================================================
// transactionalEmail.ts — Cliente Resend minimalista
// ============================================================================
// Wrapper fino sobre la API REST de Resend para emails transaccionales.
// Diseño:
//   - Función pura `buildWaitlistWelcomeEmail` que devuelve {subject, html,
//     text}: testeable sin red.
//   - `sendEmail` que llama a Resend. Silencia errores y devuelve boolean —
//     un email fallido NUNCA debe tumbar la app.
//   - Si RESEND_API_KEY no está, devuelve false sin lanzar.
//
// Marcus aprobado: no bloquea el camino crítico de POST /v1/waitlist.
// ============================================================================

import { env } from '../config/env.js';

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

const PLAN_BENEFIT: Record<WaitlistEmailInput['plan'], string> = {
  essential:
    'todo lo fiscal que un autónomo necesita: modelos 303, 130, 390, 349, 347, importar de Excel y Holded, plantillas PDF, recordatorios automáticos a tus clientes.',
  pro: 'Verifactu real con envío directo a la AEAT, TicketBAI para Euskadi, asistente IA sin límite, predicción de cashflow a 90 días y conciliación bancaria por CSV.',
  max: 'el modo asesor para llevar hasta 50 clientes desde una sola cuenta, white-label parcial (tu logo y colores) y soporte dedicado con onboarding 1:1.',
};

export interface BuiltEmail {
  subject: string;
  html: string;
  text: string;
}

export function buildWaitlistWelcomeEmail(input: WaitlistEmailInput): BuiltEmail {
  const planName = PLAN_LABEL[input.plan];
  const price = PLAN_PRICE[input.plan];
  const benefit = PLAN_BENEFIT[input.plan];

  const subject = `Estás en la lista del plan ${planName} de Gainora`;

  const html = `<!doctype html>
<html lang="es">
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;line-height:1.6;color:#1d1d1f;max-width:560px;margin:0 auto;padding:32px 20px;">
  <h1 style="font-size:22px;font-weight:700;letter-spacing:-0.02em;margin:0 0 12px;">
    Te he apuntado al plan ${planName}
  </h1>
  <p style="font-size:14.5px;margin:0 0 14px;">
    Hola. Soy Gainora, tu próxima herramienta de facturación y fiscalidad.
  </p>
  <p style="font-size:14.5px;margin:0 0 14px;">
    Acabas de apuntarte a la lista de espera del plan <strong>${planName} (${price})</strong>.
    Cuando el cobro esté activo, te aviso por aquí. Sin spam, sin trucos.
  </p>
  <div style="background:#f5f5f7;border-radius:12px;padding:16px 18px;margin:18px 0;border-left:3px solid #0A84FF;">
    <p style="font-size:13.5px;margin:0;">
      Cuando esté abierto, con ${planName} tendrás ${benefit}
    </p>
  </div>
  <p style="font-size:14.5px;margin:0 0 14px;">
    Mientras tanto, puedes ir probando con el plan <strong>Free</strong>: 5 facturas al mes,
    modelos 303 y 130 con la trazabilidad completa, calendario fiscal y avisos de plazos AEAT.
    Es suficiente para cerrar un trimestre entero.
  </p>
  <p style="font-size:14.5px;margin:18px 0 4px;">
    Si te equivocaste o ya no te interesa, responde a este correo y te quito de la lista en el día.
  </p>
  <p style="font-size:14.5px;margin:18px 0 0;">
    Un abrazo,<br/>
    <strong>El equipo de Gainora</strong>
  </p>
  <p style="color:#86868b;font-size:11.5px;margin-top:28px;border-top:1px solid #e5e5ea;padding-top:16px;">
    Sólo te enviaremos correos relacionados con tu lista de espera. Cancelas con un click cuando llegue el aviso.
  </p>
</body>
</html>`;

  const text = `Te he apuntado al plan ${planName}

Acabas de apuntarte a la lista de espera del plan ${planName} (${price}).
Cuando el cobro esté activo, te aviso por aquí. Sin spam, sin trucos.

Con ${planName} tendrás: ${benefit}

Mientras tanto, puedes ir probando con el plan Free: 5 facturas al mes,
modelos 303 y 130 con trazabilidad, calendario fiscal con avisos AEAT.

Si te equivocaste, responde a este correo y te quito.

Un abrazo,
El equipo de Gainora

---
Sólo te enviaremos correos relacionados con tu lista. Cancelas con un click cuando llegue el aviso.`;

  return { subject, html, text };
}

/** Envía un email vía Resend. Devuelve true si OK, false si no hay clave
 *  o si la API falla. NUNCA lanza — el caller no debe romper su flujo. */
export async function sendEmail(args: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<boolean> {
  const apiKey = env.RESEND_API_KEY;
  if (!apiKey) {
    // En desarrollo sin clave, no es un error — sólo silenciamos.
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
