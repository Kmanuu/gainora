import { describe, it, expect } from 'vitest';
import { generateRenewalAlerts, type Contract } from './contractRenewalAlerts.js';

const TODAY = '2026-05-25';

const c = (overrides: Partial<Contract>): Contract => ({
  id: 'c1',
  clientId: 'cli1',
  clientName: 'Acme',
  startDate: '2025-06-01',
  endDate: '2026-06-01',
  monthlyAmount: 500,
  autoRenew: false,
  noticeDays: 15,
  ...overrides,
});

describe('generateRenewalAlerts', () => {
  it('contrato lejos del fin (>horizon) no alerta', () => {
    const r = generateRenewalAlerts({
      today: TODAY,
      contracts: [c({ endDate: '2027-01-01' })],
    });
    expect(r.alerts).toHaveLength(0);
  });

  it('contrato a 7 días → URGENT', () => {
    const r = generateRenewalAlerts({
      today: TODAY,
      contracts: [c({ endDate: '2026-06-01', noticeDays: 0 })],
    });
    expect(r.alerts[0]!.urgency).toBe('URGENT');
  });

  it('pre-aviso pasado → CRITICAL', () => {
    const r = generateRenewalAlerts({
      today: TODAY,
      contracts: [c({ endDate: '2026-06-01', noticeDays: 30 })], // lastChance pasó
    });
    expect(r.alerts[0]!.urgency).toBe('CRITICAL');
  });

  it('autoRenew + en horizon → INFO', () => {
    const r = generateRenewalAlerts({
      today: TODAY,
      contracts: [c({ endDate: '2026-07-01', autoRenew: true, noticeDays: 10 })],
    });
    expect(r.alerts[0]!.urgency).toBe('INFO');
  });

  it('arrAtRisk = monthlyAmount × 12', () => {
    const r = generateRenewalAlerts({
      today: TODAY,
      contracts: [c({ endDate: '2026-06-15', monthlyAmount: 500 })],
    });
    expect(r.alerts[0]!.arrAtRisk).toBe(6000);
  });

  it('totalArrAtRisk suma sólo CRITICAL+URGENT', () => {
    const r = generateRenewalAlerts({
      today: TODAY,
      contracts: [
        c({ id: 'u', endDate: '2026-05-30', noticeDays: 30, monthlyAmount: 500 }), // CRITICAL
        c({ id: 'i', endDate: '2026-08-15', autoRenew: true, monthlyAmount: 1000 }), // INFO
      ],
    });
    expect(r.totalArrAtRisk).toBe(6000); // sólo el CRITICAL
  });

  it('byUrgency suma cuentas', () => {
    const r = generateRenewalAlerts({
      today: TODAY,
      contracts: [
        c({ id: '1', endDate: '2026-05-30', noticeDays: 30 }),
        c({ id: '2', endDate: '2026-05-30', noticeDays: 30 }),
        c({ id: '3', endDate: '2026-08-15', autoRenew: true }),
      ],
    });
    expect(r.byUrgency.CRITICAL).toBe(2);
    expect(r.byUrgency.INFO).toBe(1);
  });

  it('ordenadas por urgencia', () => {
    const r = generateRenewalAlerts({
      today: TODAY,
      contracts: [
        c({ id: '1', endDate: '2026-08-15', autoRenew: true }), // INFO
        c({ id: '2', endDate: '2026-05-30', noticeDays: 30 }), // CRITICAL
      ],
    });
    expect(r.alerts[0]!.urgency).toBe('CRITICAL');
    expect(r.alerts[1]!.urgency).toBe('INFO');
  });

  it('suggestion adaptado a CRITICAL no autoRenew', () => {
    const r = generateRenewalAlerts({
      today: TODAY,
      contracts: [c({ endDate: '2026-05-30', noticeDays: 30 })],
    });
    expect(r.alerts[0]!.suggestion).toContain('HOY');
  });
});
