import { describe, it, expect } from 'vitest';
import { buildReminder, suggestTone, type ReminderInput } from './reminderTones';

function reminder(overrides: Partial<ReminderInput> = {}): ReminderInput {
  return {
    clientFirstName: 'Pedro',
    emisorFirstName: 'Manuel',
    invoiceLabel: 'A-2026-0042',
    amount: 1500,
    daysSinceDue: -7, // 7 días para vencer
    tone: 'friendly',
    ...overrides,
  };
}

describe('buildReminder — pre-vencimiento (daysSinceDue<0)', () => {
  it('friendly: incluye "Hola" y "¡gracias!"', () => {
    const r = buildReminder(reminder({ tone: 'friendly' }));
    expect(r.body).toContain('Hola Pedro');
    expect(r.body.toLowerCase()).toContain('gracias');
  });

  it('formal: incluye "Estimado/a" y "Atentamente"', () => {
    const r = buildReminder(reminder({ tone: 'formal' }));
    expect(r.body).toContain('Estimado/a Pedro');
    expect(r.body).toContain('Atentamente');
  });

  it('firm: mensaje conciso sin floreos', () => {
    const r = buildReminder(reminder({ tone: 'firm' }));
    expect(r.body).not.toContain('Hola');
    expect(r.body).not.toContain('Estimado');
    expect(r.body.split('\n').length).toBeLessThanOrEqual(8);
  });

  it('subject menciona días restantes', () => {
    const r = buildReminder(reminder({ daysSinceDue: -10 }));
    expect(r.subject).toContain('10 días');
  });
});

describe('buildReminder — vencido (daysSinceDue>=0)', () => {
  it('friendly: tono empático ("quizás se te pasó")', () => {
    const r = buildReminder(reminder({ daysSinceDue: 5, tone: 'friendly' }));
    expect(r.body.toLowerCase()).toContain('quizás se te pasó');
  });

  it('formal: tono profesional', () => {
    const r = buildReminder(reminder({ daysSinceDue: 5, tone: 'formal' }));
    expect(r.body.toLowerCase()).toContain('pendiente');
    expect(r.body).toContain('Atentamente');
  });

  it('firm: menciona consecuencias (factoring/monitorio)', () => {
    const r = buildReminder(reminder({ daysSinceDue: 30, tone: 'firm' }));
    expect(r.body.toLowerCase()).toContain('regularice');
    expect(r.body.toLowerCase()).toMatch(/factor|monitori/);
  });

  it('subject menciona días de retraso', () => {
    const r = buildReminder(reminder({ daysSinceDue: 15 }));
    expect(r.subject).toContain('15 días');
  });
});

describe('buildReminder — portalUrl', () => {
  it('si portalUrl pasa, aparece en el body', () => {
    const r = buildReminder(reminder({ portalUrl: 'https://portal.gainora.app/c/manuel/abc' }));
    expect(r.body).toContain('portal.gainora.app/c/manuel/abc');
  });

  it('sin portalUrl, body no rompe', () => {
    const r = buildReminder(reminder({}));
    expect(r.body.length).toBeGreaterThan(50);
  });
});

describe('suggestTone', () => {
  it('cliente fiable + larga relación → friendly', () => {
    const t = suggestTone({
      averageDaysToPay: 20,
      hasOverdueHistory: false,
      relationshipMonths: 24,
    });
    expect(t).toBe('friendly');
  });

  it('cliente corporativo formal → formal', () => {
    const t = suggestTone({
      averageDaysToPay: 35,
      hasOverdueHistory: false,
      relationshipMonths: 8,
    });
    expect(t).toBe('formal');
  });

  it('cliente moroso → firm', () => {
    const t = suggestTone({
      averageDaysToPay: 75,
      hasOverdueHistory: true,
      relationshipMonths: 12,
    });
    expect(t).toBe('firm');
  });

  it('cliente nuevo → formal por defecto', () => {
    const t = suggestTone({
      averageDaysToPay: 30,
      hasOverdueHistory: false,
      relationshipMonths: 2,
    });
    expect(t).toBe('formal');
  });
});

describe('buildReminder — incluye nombres y monto', () => {
  it('siempre menciona nombre cliente', () => {
    const r = buildReminder(reminder({ clientFirstName: 'Adriana' }));
    expect(r.body).toContain('Adriana');
  });

  it('siempre menciona nombre emisor', () => {
    const r = buildReminder(reminder({ emisorFirstName: 'Manuel' }));
    expect(r.body).toContain('Manuel');
  });

  it('siempre menciona importe formateado', () => {
    const r = buildReminder(reminder({ amount: 1500.5 }));
    expect(r.body).toContain('1500.50');
  });

  it('siempre menciona invoiceLabel', () => {
    const r = buildReminder(reminder({ invoiceLabel: 'B-2026-0099' }));
    expect(r.body).toContain('B-2026-0099');
  });
});
