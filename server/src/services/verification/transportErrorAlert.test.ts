import { describe, it, expect } from 'vitest';
import {
  decideAction,
  countUnnotifiedFailures,
  type VerifactuSubmissionState,
} from './transportErrorAlert';

const NOW = new Date('2026-05-25T12:00:00Z');

function state(overrides: Partial<VerifactuSubmissionState> = {}): VerifactuSubmissionState {
  return {
    invoiceId: 'inv-1',
    invoiceLabel: 'A-2026-0042',
    status: 'TRANSPORT_ERROR',
    attempts: 3,
    lastAttemptAt: new Date('2026-05-25T11:00:00Z'),
    lastUserNotificationAt: null,
    createdAt: new Date('2026-05-25T08:00:00Z'),
    ...overrides,
  };
}

describe('decideAction', () => {
  it('estado VALIDATED → no-op', () => {
    const r = decideAction({ submission: state({ status: 'VALIDATED' }), now: NOW });
    expect(r.kind).toBe('no-op');
  });

  it('<24h en TRANSPORT_ERROR → retry-silently', () => {
    const r = decideAction({ submission: state(), now: NOW });
    expect(r.kind).toBe('retry-silently');
  });

  it('>24h sin notificar → notify-user warning', () => {
    const r = decideAction({
      submission: state({ createdAt: new Date('2026-05-23T08:00:00Z') }),
      now: NOW,
    });
    expect(r.kind).toBe('notify-user');
    if (r.kind === 'notify-user') {
      expect(r.severity).toBe('warning');
      expect(r.emailSubject).toContain('Hacienda');
    }
  });

  it('>72h o >=10 intentos → critical', () => {
    const r = decideAction({
      submission: state({
        createdAt: new Date('2026-05-21T08:00:00Z'),
        attempts: 12,
      }),
      now: NOW,
    });
    if (r.kind === 'notify-user') {
      expect(r.severity).toBe('critical');
      expect(r.emailSubject).toContain('urgente');
    }
  });

  it('ya notificado hace 12h → no re-notificar', () => {
    const r = decideAction({
      submission: state({
        createdAt: new Date('2026-05-23T00:00:00Z'),
        lastUserNotificationAt: new Date('2026-05-25T00:00:00Z'),
      }),
      now: NOW,
    });
    expect(r.kind).toBe('retry-silently');
  });

  it('notificado hace 60h → permite re-notificar', () => {
    const r = decideAction({
      submission: state({
        createdAt: new Date('2026-05-20T00:00:00Z'),
        lastUserNotificationAt: new Date('2026-05-23T00:00:00Z'),
      }),
      now: NOW,
    });
    expect(r.kind).toBe('notify-user');
  });

  it('body humano cita label y horas, no asusta', () => {
    const r = decideAction({
      submission: state({ createdAt: new Date('2026-05-23T08:00:00Z') }),
      now: NOW,
    });
    if (r.kind === 'notify-user') {
      expect(r.emailBody).toContain('A-2026-0042');
      expect(r.emailBody.toLowerCase()).toContain('hacienda');
      expect(r.emailBody.toLowerCase()).not.toContain('error fatal');
    }
  });

  it('body critical menciona certificado FNMT', () => {
    const r = decideAction({
      submission: state({
        createdAt: new Date('2026-05-21T00:00:00Z'),
        attempts: 11,
      }),
      now: NOW,
    });
    if (r.kind === 'notify-user') {
      expect(r.emailBody).toContain('FNMT');
    }
  });
});

describe('countUnnotifiedFailures', () => {
  it('cuenta TRANSPORT_ERROR >24h sin notificar', () => {
    const subs = [
      state({ invoiceId: 'a', createdAt: new Date('2026-05-22T00:00:00Z') }),
      state({ invoiceId: 'b', status: 'VALIDATED' }),
      state({ invoiceId: 'c', createdAt: new Date('2026-05-25T10:00:00Z') }),
    ];
    expect(countUnnotifiedFailures(subs, NOW)).toBe(1);
  });

  it('vacío → 0', () => {
    expect(countUnnotifiedFailures([], NOW)).toBe(0);
  });

  it('ignora ya notificadas reciente', () => {
    const subs = [
      state({
        createdAt: new Date('2026-05-22T00:00:00Z'),
        lastUserNotificationAt: new Date('2026-05-25T00:00:00Z'),
      }),
    ];
    expect(countUnnotifiedFailures(subs, NOW)).toBe(0);
  });
});
