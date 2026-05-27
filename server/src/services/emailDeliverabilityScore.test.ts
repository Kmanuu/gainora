import { describe, it, expect } from 'vitest';
import {
  scoreEmailDeliverability,
  type EmailContent,
  type AuthChecks,
} from './emailDeliverabilityScore.js';

const goodEmail: EmailContent = {
  subject: 'Tu factura del mes de mayo',
  htmlBody:
    '<p>Hola Manuel, te adjunto la factura 2026/005 por importe de 1.210 €. Saludos cordiales.</p><img src="logo.png" alt="Gainora logo" />',
  textBody:
    'Hola Manuel, te adjunto la factura 2026/005 por importe de 1.210 €. Saludos cordiales.',
  from: 'manuel@gainora.app',
  to: 'cliente@example.com',
  replyTo: 'manuel@gainora.app',
};

const allPass: AuthChecks = { spf: 'PASS', dkim: 'PASS', dmarc: 'PASS' };

describe('scoreEmailDeliverability', () => {
  it('email correcto + auth ok → EXCELLENT', () => {
    const r = scoreEmailDeliverability(goodEmail, allPass);
    expect(r.score).toBeGreaterThanOrEqual(90);
    expect(r.rating).toBe('EXCELLENT');
  });

  it('palabras SPAM en subject → score bajado', () => {
    const bad = {
      ...goodEmail,
      subject: '¡GRATIS! HAZ CLIC AQUÍ AHORA — OFERTA LIMITADA',
      textBody: 'Gana dinero ya, oferta limitada urgente, click aqui',
    };
    const r = scoreEmailDeliverability(bad, allPass);
    expect(r.score).toBeLessThan(85);
    expect(r.factors.some((f) => f.label.includes('SPAM'))).toBe(true);
  });

  it('subject mayúsculas → penaliza', () => {
    const bad = { ...goodEmail, subject: 'TU FACTURA PENDIENTE DE PAGO' };
    const r = scoreEmailDeliverability(bad, allPass);
    expect(r.factors.some((f) => f.label.includes('MAYÚSCULAS'))).toBe(true);
  });

  it('múltiples ! penaliza', () => {
    const bad = { ...goodEmail, subject: 'Tu factura está lista!!!' };
    const r = scoreEmailDeliverability(bad, allPass);
    expect(r.factors.some((f) => f.label.includes('exclamación'))).toBe(true);
  });

  it('SPF FAIL → riesgo alto', () => {
    const r = scoreEmailDeliverability(goodEmail, { ...allPass, spf: 'FAIL' });
    expect(r.score).toBeLessThan(80);
  });

  it('SPF not configured → resta', () => {
    const r = scoreEmailDeliverability(goodEmail, {
      spf: 'NOT_CONFIGURED',
      dkim: 'NOT_CONFIGURED',
      dmarc: 'NOT_CONFIGURED',
    });
    expect(r.factors.some((f) => f.label.includes('SPF no configurado'))).toBe(true);
    expect(r.factors.some((f) => f.label.includes('DKIM no configurado'))).toBe(true);
  });

  it('from y reply-to dominios diferentes → penaliza', () => {
    const bad = { ...goodEmail, replyTo: 'manuel@otrodominio.com' };
    const r = scoreEmailDeliverability(bad, allPass);
    expect(r.factors.some((f) => f.label.includes('dominios distintos'))).toBe(true);
  });

  it('imagen sin alt → penaliza', () => {
    const bad = { ...goodEmail, htmlBody: '<p>Hola</p><img src="logo.png" />' };
    const r = scoreEmailDeliverability(bad, allPass);
    expect(r.factors.some((f) => f.label.includes('alt'))).toBe(true);
  });

  it('sólo HTML, sin texto → penaliza', () => {
    const bad = { ...goodEmail, textBody: '', htmlBody: '<p>'.repeat(50) + 'hola</p>' };
    const r = scoreEmailDeliverability(bad, allPass);
    expect(r.factors.some((f) => f.label.includes('sólo HTML'))).toBe(true);
  });

  it('subject demasiado corto → penaliza', () => {
    const bad = { ...goodEmail, subject: 'Hola' };
    const r = scoreEmailDeliverability(bad, allPass);
    expect(r.factors.some((f) => f.label.includes('corto'))).toBe(true);
  });

  it('subject demasiado largo → penaliza', () => {
    const bad = { ...goodEmail, subject: 'a'.repeat(110) };
    const r = scoreEmailDeliverability(bad, allPass);
    expect(r.factors.some((f) => f.label.includes('largo'))).toBe(true);
  });

  it('sugerencias accionables presentes en mal email', () => {
    const bad = {
      ...goodEmail,
      subject: 'GRATIS!!! HAZ CLIC AQUÍ',
      htmlBody: '<p>algo</p>',
      textBody: '',
    };
    const r = scoreEmailDeliverability(bad, { spf: 'NOT_CONFIGURED', dkim: 'NOT_CONFIGURED' });
    expect(r.suggestions.length).toBeGreaterThan(2);
  });

  it('score nunca <0 ni >100', () => {
    const r = scoreEmailDeliverability(goodEmail, allPass);
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
  });

  it('rating coherente con score', () => {
    const r1 = scoreEmailDeliverability(goodEmail, allPass);
    expect(r1.rating).toBe('EXCELLENT');
    const r2 = scoreEmailDeliverability(
      {
        ...goodEmail,
        subject: 'gratis click aqui',
        textBody: 'gratis click aqui urgente gana dinero',
      },
      { spf: 'FAIL', dkim: 'FAIL', dmarc: 'FAIL' },
    );
    expect(r2.rating).toBe('POOR');
  });
});
