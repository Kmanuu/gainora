import { describe, it, expect } from 'vitest';
import { buildManuelInboxEmail, type HelpRequest } from './manuelInbox';

const NORMAL_REQ: HelpRequest = {
  tenantId: 'tenant-1',
  userName: 'Adriana Ferrer',
  userEmail: 'adriana@gestoria.es',
  contextPath: '/clientes',
  userMessage: 'No sé cómo borrar un cliente que ya no me factura',
  requestedAt: new Date('2026-05-25T14:00:00Z'),
};

describe('buildManuelInboxEmail', () => {
  it('genera bundle con subject + bodyHtml + auto-reply', () => {
    const b = buildManuelInboxEmail(NORMAL_REQ);
    expect(b.subject).toContain('Adriana Ferrer');
    expect(b.subject).toContain('/clientes');
    expect(b.bodyHtml).toContain('adriana@gestoria.es');
    expect(b.userAutoReplyHtml).toContain('Manuel');
  });

  it('NO urgente por defecto en path normal', () => {
    const b = buildManuelInboxEmail(NORMAL_REQ);
    expect(b.isUrgent).toBe(false);
    expect(b.subject).not.toContain('🔴');
  });

  it('URGENTE si path es /facturas/nueva', () => {
    const b = buildManuelInboxEmail({
      ...NORMAL_REQ,
      contextPath: '/facturas/nueva',
    });
    expect(b.isUrgent).toBe(true);
    expect(b.subject).toContain('🔴 URGENTE');
  });

  it('URGENTE si path es /verifactu', () => {
    const b = buildManuelInboxEmail({
      ...NORMAL_REQ,
      contextPath: '/verifactu/submit',
    });
    expect(b.isUrgent).toBe(true);
  });

  it('URGENTE si mensaje contiene "error"', () => {
    const b = buildManuelInboxEmail({
      ...NORMAL_REQ,
      userMessage: 'me da error al guardar',
    });
    expect(b.isUrgent).toBe(true);
  });

  it('URGENTE si mensaje contiene "multa"', () => {
    const b = buildManuelInboxEmail({
      ...NORMAL_REQ,
      userMessage: 'tengo miedo de que me caiga una multa',
    });
    expect(b.isUrgent).toBe(true);
  });

  it('SLA 4h si urgente, 24h si normal', () => {
    const urgent = buildManuelInboxEmail({
      ...NORMAL_REQ,
      contextPath: '/facturas/nueva',
    });
    expect(urgent.userAutoReplyHtml).toContain('4 horas');
    expect(urgent.bodyHtml).toContain('4 horas');

    const normal = buildManuelInboxEmail(NORMAL_REQ);
    expect(normal.userAutoReplyHtml).toContain('24 horas');
  });

  it('body incluye instrucciones de acción para Manuel', () => {
    const b = buildManuelInboxEmail(NORMAL_REQ);
    expect(b.bodyHtml).toContain('Loom');
    expect(b.bodyHtml).toContain('SLA');
  });

  it('auto-reply es personal en primera persona', () => {
    const b = buildManuelInboxEmail(NORMAL_REQ);
    expect(b.userAutoReplyHtml).toContain('Soy Manuel');
    expect(b.userAutoReplyHtml.toLowerCase()).toContain('fundador');
  });

  it('auto-reply incluye nombre si está disponible', () => {
    const b = buildManuelInboxEmail(NORMAL_REQ);
    expect(b.userAutoReplyHtml).toContain('Adriana Ferrer');
  });

  it('escape HTML defensivo en userMessage', () => {
    const b = buildManuelInboxEmail({
      ...NORMAL_REQ,
      userMessage: '<script>alert("xss")</script>',
    });
    expect(b.bodyHtml).not.toContain('<script>alert');
    expect(b.bodyHtml).toContain('&lt;script&gt;');
  });

  it('si NO hay userMessage, dice "no escribió mensaje"', () => {
    const b = buildManuelInboxEmail({ ...NORMAL_REQ, userMessage: '' });
    expect(b.bodyHtml).toContain('no escribió mensaje');
  });

  it('contextData en JSON formateado', () => {
    const b = buildManuelInboxEmail({
      ...NORMAL_REQ,
      contextData: { invoiceId: 'abc', amount: 1500 },
    });
    expect(b.bodyHtml).toContain('invoiceId');
    expect(b.bodyHtml).toContain('abc');
  });

  it('screenshot URL aparece como link si presente', () => {
    const b = buildManuelInboxEmail({
      ...NORMAL_REQ,
      screenshotUrl: 'https://i.imgur.com/abc.png',
    });
    expect(b.bodyHtml).toContain('https://i.imgur.com/abc.png');
  });
});
