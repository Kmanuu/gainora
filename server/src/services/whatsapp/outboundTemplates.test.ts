import { describe, it, expect } from 'vitest';
import { buildOutboundMessage, shouldSendNow } from './outboundTemplates';

describe('buildOutboundMessage — invoice-paid', () => {
  it('mensaje normal con cantidad', () => {
    const r = buildOutboundMessage({
      kind: 'invoice-paid',
      invoiceLabel: 'A-2026-0042',
      clientName: 'Pedro',
      amount: 1500,
    });
    expect(r.text).toContain('Pedro');
    expect(r.text).toContain('A-2026-0042');
    expect(r.text).toContain('1500.00€');
    expect(r.priority).toBe('normal');
  });
});

describe('buildOutboundMessage — pre-vencimiento', () => {
  it('vence hoy → priority high', () => {
    const r = buildOutboundMessage({
      kind: 'pre-vencimiento',
      invoiceLabel: 'A001',
      clientName: 'X',
      daysRemaining: 0,
      amount: 500,
    });
    expect(r.priority).toBe('high');
    expect(r.text.toLowerCase()).toContain('hoy vence');
  });

  it('vencida (negativos) → priority high con menciona recordatorio formal', () => {
    const r = buildOutboundMessage({
      kind: 'pre-vencimiento',
      invoiceLabel: 'A001',
      clientName: 'X',
      daysRemaining: -10,
      amount: 500,
    });
    expect(r.priority).toBe('high');
    expect(r.text.toLowerCase()).toContain('10 días sin pagar');
  });

  it('aún quedan días → priority normal', () => {
    const r = buildOutboundMessage({
      kind: 'pre-vencimiento',
      invoiceLabel: 'A001',
      clientName: 'X',
      daysRemaining: 7,
      amount: 500,
    });
    expect(r.priority).toBe('normal');
  });
});

describe('buildOutboundMessage — tax-deadline', () => {
  it('vencido (negativo) → priority high con "PLAZO VENCIDO"', () => {
    const r = buildOutboundMessage({
      kind: 'tax-deadline',
      modelo: '303',
      daysRemaining: -2,
      amountToPay: 1500,
    });
    expect(r.priority).toBe('high');
    expect(r.text).toContain('PLAZO VENCIDO');
  });

  it('3 días o menos → priority high', () => {
    const r = buildOutboundMessage({
      kind: 'tax-deadline',
      modelo: '303',
      daysRemaining: 2,
      amountToPay: 1500,
    });
    expect(r.priority).toBe('high');
  });

  it('más de 3 días → priority normal', () => {
    const r = buildOutboundMessage({
      kind: 'tax-deadline',
      modelo: '303',
      daysRemaining: 15,
      amountToPay: 1500,
    });
    expect(r.priority).toBe('normal');
  });
});

describe('buildOutboundMessage — fiscal-insight', () => {
  it('critical → priority high con 🚨', () => {
    const r = buildOutboundMessage({
      kind: 'fiscal-insight',
      severity: 'critical',
      title: 'Riesgo TGSS',
      body: 'Body',
    });
    expect(r.priority).toBe('high');
    expect(r.text).toContain('🚨');
  });

  it('warning → ⚠️ + normal priority', () => {
    const r = buildOutboundMessage({
      kind: 'fiscal-insight',
      severity: 'warning',
      title: 'Algo a revisar',
      body: 'Body',
    });
    expect(r.text).toContain('⚠️');
    expect(r.priority).toBe('normal');
  });

  it('action sugerida aparece tras 👉', () => {
    const r = buildOutboundMessage({
      kind: 'fiscal-insight',
      severity: 'info',
      title: 'Info',
      body: 'Body',
      suggestedAction: 'Haz X',
    });
    expect(r.text).toContain('👉 Haz X');
  });
});

describe('buildOutboundMessage — verifactu-rejected', () => {
  it('mensaje no alarmista', () => {
    const r = buildOutboundMessage({
      kind: 'verifactu-rejected',
      invoiceLabel: 'A001',
      reason: 'NIF inválido',
    });
    expect(r.text.toLowerCase()).toContain('no se ha perdido');
    expect(r.text).toContain('NIF inválido');
    expect(r.priority).toBe('high');
  });
});

describe('shouldSendNow', () => {
  it('priority high siempre envía', () => {
    const r = shouldSendNow({ text: 'x', priority: 'high' }, new Date('2026-05-25T03:00:00'));
    expect(r).toBe(true);
  });

  it('priority normal entre 9-21 envía', () => {
    const r = shouldSendNow({ text: 'x', priority: 'normal' }, new Date('2026-05-25T12:00:00'));
    expect(r).toBe(true);
  });

  it('priority normal fuera de horario NO envía', () => {
    const r = shouldSendNow({ text: 'x', priority: 'normal' }, new Date('2026-05-25T02:00:00'));
    expect(r).toBe(false);
  });

  it('priority normal a las 22 NO envía', () => {
    const r = shouldSendNow({ text: 'x', priority: 'normal' }, new Date('2026-05-25T22:00:00'));
    expect(r).toBe(false);
  });
});
