import { describe, it, expect } from 'vitest';
import { buildReminderSchedule, nextReminder } from './reminderSchedule.js';

describe('buildReminderSchedule', () => {
  it('vence en 10 días → primer recordatorio en 5 días', () => {
    const r = buildReminderSchedule({
      invoiceId: '1',
      invoiceNumber: '2026/001',
      clientName: 'Acme',
      dueDate: '2026-06-04',
      today: '2026-05-25',
    });
    expect(r.length).toBeGreaterThan(0);
    expect(r[0]!.scheduledFor).toBe('2026-05-30');
    expect(r[0]!.tone).toBe('FRIENDLY');
  });

  it('vence hoy → recordatorio neutral hoy', () => {
    const r = buildReminderSchedule({
      invoiceId: '1',
      invoiceNumber: '2026/001',
      clientName: 'Acme',
      dueDate: '2026-05-25',
      today: '2026-05-25',
    });
    expect(r[0]!.tone).toBe('NEUTRAL');
  });

  it('vencimiento pasado → siguientes recordatorios escalados', () => {
    const r = buildReminderSchedule({
      invoiceId: '1',
      invoiceNumber: '2026/001',
      clientName: 'Acme',
      dueDate: '2026-05-01',
      today: '2026-05-25',
    });
    // dueDate + 30 = 2026-05-31. Sólo último 'FINAL' está en el futuro.
    expect(r.length).toBeGreaterThanOrEqual(1);
    expect(r.every((x) => x.scheduledFor >= '2026-05-25')).toBe(true);
  });

  it('si está pagada → vacío', () => {
    const r = buildReminderSchedule({
      invoiceId: '1',
      invoiceNumber: '2026/001',
      clientName: 'Acme',
      dueDate: '2026-06-04',
      today: '2026-05-25',
      isPaid: true,
    });
    expect(r).toHaveLength(0);
  });

  it('subject contiene número de factura', () => {
    const r = buildReminderSchedule({
      invoiceId: '1',
      invoiceNumber: '2026/042',
      clientName: 'Acme',
      dueDate: '2026-06-04',
      today: '2026-05-25',
    });
    expect(r[0]!.subject).toContain('2026/042');
  });

  it('tones escalan de FRIENDLY a FINAL', () => {
    const r = buildReminderSchedule({
      invoiceId: '1',
      invoiceNumber: '2026/001',
      clientName: 'Acme',
      dueDate: '2026-06-04',
      today: '2026-05-25',
    });
    const tones = r.map((x) => x.tone);
    expect(tones).toContain('FRIENDLY');
    expect(tones).toContain('FINAL');
  });

  it('ordenado cronológicamente', () => {
    const r = buildReminderSchedule({
      invoiceId: '1',
      invoiceNumber: '2026/001',
      clientName: 'Acme',
      dueDate: '2026-06-04',
      today: '2026-05-25',
    });
    for (let i = 1; i < r.length; i++) {
      expect(r[i]!.scheduledFor >= r[i - 1]!.scheduledFor).toBe(true);
    }
  });

  it('bodyKey identifica plantilla', () => {
    const r = buildReminderSchedule({
      invoiceId: '1',
      invoiceNumber: '2026/001',
      clientName: 'Acme',
      dueDate: '2026-06-04',
      today: '2026-05-25',
    });
    expect(r[0]!.bodyKey).toContain('reminder.');
  });
});

describe('nextReminder', () => {
  it('devuelve el próximo', () => {
    const r = nextReminder({
      invoiceId: '1',
      invoiceNumber: '2026/001',
      clientName: 'Acme',
      dueDate: '2026-06-04',
      today: '2026-05-25',
    });
    expect(r?.tone).toBe('FRIENDLY');
  });

  it('null si todo pasó', () => {
    const r = nextReminder({
      invoiceId: '1',
      invoiceNumber: '2026/001',
      clientName: 'Acme',
      dueDate: '2026-01-01',
      today: '2027-01-01',
    });
    expect(r).toBeNull();
  });
});
