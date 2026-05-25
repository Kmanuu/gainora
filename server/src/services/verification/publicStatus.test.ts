import { describe, it, expect } from 'vitest';
import { buildPublicStatus, type PublicStatusInput } from './publicStatus';

const NOW = new Date('2026-05-25T12:00:00Z');

function ok(): PublicStatusInput {
  return {
    rollPaymentsCron: {
      lastSuccessAt: new Date('2026-05-25T03:00:00Z'),
      expectedFrequencyHours: 24,
      nextRunAt: new Date('2026-05-26T03:00:00Z'),
    },
    idempotencyCleanupCron: {
      lastSuccessAt: new Date('2026-05-25T11:17:00Z'),
      expectedFrequencyHours: 1,
      nextRunAt: new Date('2026-05-25T12:17:00Z'),
    },
    database: {
      lastPingAt: new Date('2026-05-25T11:59:55Z'),
      isReachable: true,
    },
    resendApi: {
      lastSuccessAt: new Date('2026-05-25T11:50:00Z'),
      isReachable: true,
    },
    now: NOW,
  };
}

describe('buildPublicStatus', () => {
  it('todo operativo → overall operational', () => {
    const out = buildPublicStatus(ok());
    expect(out.overallStatus).toBe('operational');
    expect(out.humanSummary.toLowerCase()).toContain('normalidad');
  });

  it('expone 4 componentes', () => {
    const out = buildPublicStatus(ok());
    expect(out.components).toHaveLength(4);
    expect(out.components.map((c) => c.id)).toContain('database');
    expect(out.components.map((c) => c.id)).toContain('roll-payments-cron');
  });

  it('base de datos no reachable → overall down', () => {
    const input = ok();
    input.database = { lastPingAt: new Date(), isReachable: false };
    const out = buildPublicStatus(input);
    expect(out.overallStatus).toBe('down');
  });

  it('cron diario que lleva 36h sin ejecutar → degradado', () => {
    const input = ok();
    input.rollPaymentsCron.lastSuccessAt = new Date('2026-05-24T00:00:00Z');
    const out = buildPublicStatus(input);
    expect(out.components.find((c) => c.id === 'roll-payments-cron')?.status).toBe('degraded');
  });

  it('cron diario que lleva 50h → down', () => {
    const input = ok();
    input.rollPaymentsCron.lastSuccessAt = new Date('2026-05-23T10:00:00Z');
    const out = buildPublicStatus(input);
    expect(out.components.find((c) => c.id === 'roll-payments-cron')?.status).toBe('down');
    expect(out.overallStatus).toBe('down');
  });

  it('cron horario que lleva 1h05min → operativo (dentro de tolerancia)', () => {
    const input = ok();
    input.idempotencyCleanupCron.lastSuccessAt = new Date('2026-05-25T10:55:00Z');
    const out = buildPublicStatus(input);
    expect(out.components.find((c) => c.id === 'idempotency-cleanup-cron')?.status).toBe(
      'operational',
    );
  });

  it('resend caído → degraded, no down', () => {
    const input = ok();
    input.resendApi = { lastSuccessAt: null, isReachable: false };
    const out = buildPublicStatus(input);
    expect(out.components.find((c) => c.id === 'resend-email')?.status).toBe('degraded');
    expect(out.overallStatus).toBe('degraded');
  });

  it('mensaje degradado tranquiliza sobre datos seguros', () => {
    const input = ok();
    input.resendApi = { lastSuccessAt: null, isReachable: false };
    const out = buildPublicStatus(input);
    expect(out.humanSummary.toLowerCase()).toContain('seguros');
  });

  it('lastSuccessAt null → cron en down', () => {
    const input = ok();
    input.rollPaymentsCron.lastSuccessAt = null;
    const out = buildPublicStatus(input);
    expect(out.components.find((c) => c.id === 'roll-payments-cron')?.status).toBe('down');
  });

  it('generatedAt es ISO', () => {
    const out = buildPublicStatus(ok());
    expect(out.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('humanMessage de cada componente en castellano', () => {
    const out = buildPublicStatus(ok());
    for (const c of out.components) {
      expect(c.humanMessage.length).toBeGreaterThan(10);
    }
  });
});
