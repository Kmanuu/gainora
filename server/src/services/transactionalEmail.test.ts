// ============================================================================
// transactionalEmail.test.ts — Builders puros sin tocar la red
// ============================================================================

import { describe, it, expect } from 'vitest';
import { buildWaitlistWelcomeEmail, buildAsesorInvitationEmail } from './transactionalEmail.js';

describe('buildWaitlistWelcomeEmail', () => {
  it('Essential incluye el nombre y el precio', () => {
    const out = buildWaitlistWelcomeEmail({ email: 'x@y.com', plan: 'essential' });
    expect(out.subject).toContain('Essential');
    expect(out.html).toContain('9,90€/mes');
  });

  it('Pro incluye el precio Pro', () => {
    const out = buildWaitlistWelcomeEmail({ email: 'x@y.com', plan: 'pro' });
    expect(out.subject).toContain('Pro');
    expect(out.html).toContain('19,90€/mes');
  });

  it('Max incluye el precio Max', () => {
    const out = buildWaitlistWelcomeEmail({ email: 'x@y.com', plan: 'max' });
    expect(out.html).toContain('49,90€/mes');
  });
});

describe('buildAsesorInvitationEmail', () => {
  function base() {
    return {
      invitedEmail: 'cliente@ejemplo.com',
      asesorName: 'Adriana Ferrer',
      asesorEmail: 'adriana@asesoria.es',
      acceptUrl: 'https://gainora.app/accept-asesor-invite?token=abcdef123456',
      expiresAt: new Date('2026-05-29T10:00:00Z'),
    };
  }

  it('subject contiene el nombre del asesor y "Gainora"', () => {
    const { subject } = buildAsesorInvitationEmail(base());
    expect(subject).toBe('Adriana Ferrer quiere ser tu asesor en Gainora');
  });

  it('html incluye nombre, email del asesor y el botón con la URL', () => {
    const { html } = buildAsesorInvitationEmail(base());
    expect(html).toContain('Adriana Ferrer');
    expect(html).toContain('adriana@asesoria.es');
    expect(html).toContain('https://gainora.app/accept-asesor-invite?token=abcdef123456');
    expect(html).toContain('Aceptar invitación');
  });

  it('text version no contiene HTML', () => {
    const { text } = buildAsesorInvitationEmail(base());
    expect(text).not.toContain('<');
    expect(text).toContain('Adriana Ferrer');
    expect(text).toContain('https://gainora.app/accept-asesor-invite?token=abcdef123456');
  });

  it('formato de fecha de expiración en castellano (es-ES)', () => {
    const { html, text } = buildAsesorInvitationEmail(base());
    // 29 de mayo (puede salir 28 según timezone del runner)
    expect(html).toMatch(/(29|28) de mayo de 2026/);
    expect(text).toMatch(/(29|28) de mayo de 2026/);
  });

  it('inviteMessage opcional aparece en bloque destacado cuando está', () => {
    const input = base();
    const { html, text } = buildAsesorInvitationEmail({
      ...input,
      inviteMessage: 'Te aviso para llevar el 303 de este trimestre.',
    });
    expect(html).toContain('Te aviso para llevar el 303 de este trimestre.');
    expect(text).toContain('Te aviso para llevar el 303 de este trimestre.');
  });

  it('sin inviteMessage no aparece el bloque destacado', () => {
    const { html } = buildAsesorInvitationEmail(base());
    expect(html).not.toContain('font-style:italic');
  });

  it('escapa HTML peligroso en nombre del asesor', () => {
    const input = base();
    input.asesorName = '<script>alert(1)</script>';
    const { html } = buildAsesorInvitationEmail(input);
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('escapa HTML peligroso en inviteMessage', () => {
    const input = base();
    const { html } = buildAsesorInvitationEmail({
      ...input,
      inviteMessage: '<img src=x onerror=alert(1)>',
    });
    expect(html).not.toContain('<img src=x onerror=alert(1)>');
    expect(html).toContain('&lt;img');
  });

  it('incluye el mensaje legal "¿No esperabas este correo?"', () => {
    const { html, text } = buildAsesorInvitationEmail(base());
    expect(html).toContain('¿No esperabas este correo?');
    expect(text).toContain('¿No esperabas este correo?');
  });

  it('menciona la opción de revocar el acceso', () => {
    const { html, text } = buildAsesorInvitationEmail(base());
    expect(html).toMatch(/revocar/i);
    expect(text).toMatch(/revocar/i);
  });
});
