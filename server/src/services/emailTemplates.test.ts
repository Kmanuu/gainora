import { describe, it, expect } from 'vitest';
import {
  greetingForHourMadrid,
  escapeHtml,
  buildHumanEmail,
  buildWaitlistConfirmation,
  buildAsesorInvitation,
  buildPreVencimientoReminder,
  buildVerifactuRejection,
} from './emailTemplates';

describe('greetingForHourMadrid', () => {
  it('Buenos días entre 6 y 14', () => {
    expect(greetingForHourMadrid(8)).toBe('Buenos días');
    expect(greetingForHourMadrid(13)).toBe('Buenos días');
  });
  it('Buenas tardes entre 14 y 22', () => {
    expect(greetingForHourMadrid(14)).toBe('Buenas tardes');
    expect(greetingForHourMadrid(21)).toBe('Buenas tardes');
  });
  it('Buenas noches >= 22 o < 6', () => {
    expect(greetingForHourMadrid(22)).toBe('Buenas noches');
    expect(greetingForHourMadrid(2)).toBe('Buenas noches');
    expect(greetingForHourMadrid(5)).toBe('Buenas noches');
  });
});

describe('escapeHtml', () => {
  it('escapa los 5 chars peligrosos', () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;',
    );
  });
  it('preserva texto normal', () => {
    expect(escapeHtml('Hola Manuel')).toBe('Hola Manuel');
  });
  it('escapa apóstrofes', () => {
    expect(escapeHtml("L'Alfa")).toBe('L&#x27;Alfa');
  });
});

describe('buildHumanEmail', () => {
  it('incluye nombre cuando se pasa', () => {
    const { html } = buildHumanEmail({
      recipientName: 'Manuel',
      subject: 's',
      body: 'b',
    });
    expect(html).toContain('Hola, Manuel');
  });

  it('omite coma cuando no hay nombre', () => {
    const { html } = buildHumanEmail({ subject: 's', body: 'b' });
    expect(html).toContain('Hola,</p>');
  });

  it('usa el greeting forzado si se pasa', () => {
    const { html } = buildHumanEmail({
      greeting: 'Buenos días',
      subject: 's',
      body: 'b',
    });
    expect(html).toContain('Buenos días,');
  });

  it('renderiza CTA primario con su URL', () => {
    const { html } = buildHumanEmail({
      subject: 's',
      body: 'b',
      primaryCta: { text: 'Ver factura', url: 'https://gainora.app/x' },
    });
    expect(html).toContain('https://gainora.app/x');
    expect(html).toContain('Ver factura');
  });

  it('renderiza CTA secundario como link de texto', () => {
    const { html } = buildHumanEmail({
      subject: 's',
      body: 'b',
      secondaryCta: { text: 'rechazar', url: 'https://x' },
    });
    expect(html).toContain('rechazar');
  });

  it('escapa nombre y body para prevenir XSS', () => {
    const { html } = buildHumanEmail({
      recipientName: '<img src=x onerror=y>',
      subject: 's',
      body: '<script>alert(1)</script>',
    });
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<script>alert(1)');
    expect(html).toContain('&lt;script&gt;');
  });

  it('siempre incluye firma humana y footer', () => {
    const { html } = buildHumanEmail({ subject: 's', body: 'b' });
    expect(html).toContain('El equipo de Gainora');
    expect(html).toContain('Gainora — Control fiscal');
    expect(html).toContain('preferencias');
  });

  it('postscript se renderiza si se pasa', () => {
    const { html } = buildHumanEmail({
      subject: 's',
      body: 'b',
      postscript: 'esto es una nota humana',
    });
    expect(html).toContain('esto es una nota humana');
  });
});

describe('buildWaitlistConfirmation', () => {
  it('asunto y body mencionan el plan', () => {
    const { subject, html } = buildWaitlistConfirmation('Adriana', 'Pro');
    expect(subject).toContain('Pro');
    expect(html).toContain('Pro');
    expect(html).toContain('Adriana');
  });

  it('postscript invita a responder al email', () => {
    const { html } = buildWaitlistConfirmation('x', 'Free');
    expect(html.toLowerCase()).toContain('responde');
  });
});

describe('buildAsesorInvitation', () => {
  it('incluye nombre del asesor y URL de invitación', () => {
    const { subject, html } = buildAsesorInvitation(
      'Elena Vargas',
      'Manuel',
      'https://gainora.app/invitacion/abc123',
    );
    expect(subject).toContain('Elena Vargas');
    expect(html).toContain('Elena Vargas');
    expect(html).toContain('https://gainora.app/invitacion/abc123');
  });

  it('incluye link de rechazar como secondary CTA', () => {
    const { html } = buildAsesorInvitation('x', 'y', 'https://a.b');
    expect(html).toContain('action=reject');
    expect(html).toContain('rechazar');
  });
});

describe('buildPreVencimientoReminder', () => {
  it('"vence HOY" para 0 días', () => {
    const { subject } = buildPreVencimientoReminder('x', 'A0001', '500', 0);
    expect(subject).toContain('vence HOY');
  });
  it('"vence mañana" para 1 día', () => {
    const { subject } = buildPreVencimientoReminder('x', 'A0001', '500', 1);
    expect(subject).toContain('vence mañana');
  });
  it('"vence en N días" para >= 2', () => {
    const { subject } = buildPreVencimientoReminder('x', 'A0001', '500', 7);
    expect(subject).toContain('vence en 7 días');
  });
  it('disculpa si ya está pagada', () => {
    const { html } = buildPreVencimientoReminder('x', 'A0001', '500', 0);
    expect(html.toLowerCase()).toContain('si ya está pagada');
    expect(html.toLowerCase()).toContain('disculpa');
  });
});

describe('buildVerifactuRejection', () => {
  it('asunto humano sin alarmas innecesarias', () => {
    const { subject } = buildVerifactuRejection('Manuel', 'A0001', 'NIF no válido');
    expect(subject).toContain('Acción necesaria');
    expect(subject).toContain('A0001');
    expect(subject).not.toContain('ERROR');
    expect(subject).not.toContain('!!');
  });
  it('explica el motivo y tranquiliza', () => {
    const { html } = buildVerifactuRejection('x', 'A0001', 'Hash no encadena');
    expect(html).toContain('Hash no encadena');
    expect(html.toLowerCase()).toContain('no se ha perdido');
  });
});
