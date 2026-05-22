// ============================================================================
// transactionalEmail.test.ts — Builder del email de bienvenida (función pura)
// ============================================================================

import { describe, it, expect } from 'vitest';
import { buildWaitlistWelcomeEmail } from './transactionalEmail.js';

describe('buildWaitlistWelcomeEmail', () => {
  it('Essential incluye el nombre y el precio 9,90€', () => {
    const { subject, html, text } = buildWaitlistWelcomeEmail({
      email: 'adriana@example.com',
      plan: 'essential',
    });
    expect(subject).toContain('Essential');
    expect(html).toContain('Essential');
    expect(html).toContain('9,90€/mes');
    expect(text).toContain('Essential');
    expect(text).toContain('9,90€/mes');
  });

  it('Pro destaca Verifactu, TicketBAI e IA ilimitada', () => {
    const { html, text } = buildWaitlistWelcomeEmail({ email: 'x@y.com', plan: 'pro' });
    expect(html).toContain('Verifactu real');
    expect(html).toContain('TicketBAI');
    expect(html).toContain('asistente IA sin límite');
    expect(text).toContain('Verifactu real');
  });

  it('Max destaca modo asesor 50 clientes + white-label', () => {
    const { html } = buildWaitlistWelcomeEmail({ email: 'x@y.com', plan: 'max' });
    expect(html).toContain('hasta 50 clientes');
    expect(html).toContain('white-label');
  });

  it('todos los planes incluyen mención del plan Free como puente', () => {
    for (const plan of ['essential', 'pro', 'max'] as const) {
      const { html, text } = buildWaitlistWelcomeEmail({ email: 'x@y.com', plan });
      expect(html).toMatch(/plan <strong>Free<\/strong>/);
      expect(text).toContain('plan Free');
    }
  });

  it('subject sigue el patrón "Estás en la lista del plan X de Gainora"', () => {
    const a = buildWaitlistWelcomeEmail({ email: 'x@y.com', plan: 'essential' }).subject;
    const b = buildWaitlistWelcomeEmail({ email: 'x@y.com', plan: 'pro' }).subject;
    const c = buildWaitlistWelcomeEmail({ email: 'x@y.com', plan: 'max' }).subject;
    expect(a).toBe('Estás en la lista del plan Essential de Gainora');
    expect(b).toBe('Estás en la lista del plan Pro de Gainora');
    expect(c).toBe('Estás en la lista del plan Max de Gainora');
  });

  it('html contiene los meta tags de respuesta humana', () => {
    const { html } = buildWaitlistWelcomeEmail({ email: 'x@y.com', plan: 'pro' });
    expect(html).toContain('responde a este correo');
    expect(html).toContain('Sin spam');
    expect(html.toLowerCase()).toContain('cancelas con un click');
  });

  it('text version tiene CTA de respuesta humana sin HTML', () => {
    const { text } = buildWaitlistWelcomeEmail({ email: 'x@y.com', plan: 'pro' });
    expect(text).toContain('responde a este correo');
    expect(text).not.toContain('<');
  });
});
