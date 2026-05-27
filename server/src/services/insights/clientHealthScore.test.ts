import { describe, it, expect } from 'vitest';
import {
  computeClientHealth,
  type ClientInvoiceSummary,
  type ClientHealthInput,
} from './clientHealthScore.js';

const baseInv = (overrides: Partial<ClientInvoiceSummary> = {}): ClientInvoiceSummary => ({
  invoiceId: `inv_${Math.random().toString(36).slice(2, 6)}`,
  issueDate: '2026-01-15',
  dueDate: '2026-02-15',
  paidAt: '2026-02-15',
  amount: 1000,
  badDebt: false,
  ...overrides,
});

describe('computeClientHealth', () => {
  it('cliente sin historial → NEW score 50', () => {
    const r = computeClientHealth({
      clientId: 'c1',
      clientName: 'Acme',
      invoices: [],
    });
    expect(r.rating).toBe('NEW');
    expect(r.score).toBe(50);
    expect(r.recommendations[0]).toContain('sin historial');
  });

  it('cliente que paga a tiempo siempre → score alto', () => {
    const invs = [
      baseInv({ paidAt: '2026-02-10' }),
      baseInv({ issueDate: '2026-02-15', dueDate: '2026-03-15', paidAt: '2026-03-10' }),
      baseInv({ issueDate: '2026-03-15', dueDate: '2026-04-15', paidAt: '2026-04-15' }),
    ];
    const r = computeClientHealth({
      clientId: 'c1',
      clientName: 'Acme',
      invoices: invs,
    });
    expect(r.rating).toBe('GREEN');
    expect(r.score).toBeGreaterThanOrEqual(75);
    expect(r.signals.onTimeRate).toBe(1);
    expect(r.signals.avgDaysLate).toBe(0);
  });

  it('cliente con bad debt → score significativamente bajo', () => {
    const invs = [
      baseInv({ badDebt: true, paidAt: null }),
      baseInv({ badDebt: true, paidAt: null }),
      baseInv({ paidAt: null }),
    ];
    const r = computeClientHealth({
      clientId: 'c1',
      clientName: 'Acme',
      invoices: invs,
    });
    expect(['YELLOW', 'RED']).toContain(r.rating);
    expect(r.score).toBeLessThan(75);
    expect(r.signals.badDebtRate).toBeGreaterThan(0.5);
  });

  it('cliente combinando bad debt + dispute + retraso extremo → RED', () => {
    const invs = [
      baseInv({ badDebt: true, paidAt: null, hadDispute: true }),
      baseInv({ badDebt: true, paidAt: null, hadDispute: true }),
      baseInv({ paidAt: '2026-05-15', hadDispute: true }), // 3 meses tarde
    ];
    const r = computeClientHealth({
      clientId: 'c1',
      clientName: 'Acme',
      invoices: invs,
    });
    expect(r.rating).toBe('RED');
    expect(r.score).toBeLessThan(50);
  });

  it('paga tarde → reduce score', () => {
    const onTime = computeClientHealth({
      clientId: 'a',
      clientName: 'on-time',
      invoices: [baseInv({ paidAt: '2026-02-15' })],
    });
    const late = computeClientHealth({
      clientId: 'b',
      clientName: 'late',
      invoices: [baseInv({ paidAt: '2026-03-15' })], // 28 días tarde
    });
    expect(late.score).toBeLessThan(onTime.score);
    expect(late.signals.avgDaysLate).toBeGreaterThan(20);
  });

  it('dispute reduce score', () => {
    const invs = [baseInv({ hadDispute: true }), baseInv({ hadDispute: true }), baseInv()];
    const r = computeClientHealth({
      clientId: 'c',
      clientName: 'disp',
      invoices: invs,
    });
    expect(r.signals.disputeRate).toBeGreaterThan(0.5);
  });

  it('frequency score alto si facturas mensuales', () => {
    const invs = [
      baseInv({ issueDate: '2026-01-15' }),
      baseInv({ issueDate: '2026-02-15' }),
      baseInv({ issueDate: '2026-03-15' }),
      baseInv({ issueDate: '2026-04-15' }),
    ];
    const r = computeClientHealth({
      clientId: 'c',
      clientName: 'freq',
      invoices: invs,
    });
    expect(r.signals.frequencyScore).toBeGreaterThan(0.7);
  });

  it('frequency score bajo si una al año', () => {
    const invs = [
      baseInv({ issueDate: '2024-01-15' }),
      baseInv({ issueDate: '2025-01-15' }),
      baseInv({ issueDate: '2026-01-15' }),
    ];
    const r = computeClientHealth({
      clientId: 'c',
      clientName: 'rare',
      invoices: invs,
    });
    expect(r.signals.frequencyScore).toBeLessThan(0.3);
  });

  it('volumeScore relativo al top', () => {
    const invs = [baseInv({ amount: 1000 })];
    const r = computeClientHealth({
      clientId: 'c',
      clientName: 'small',
      invoices: invs,
      topClientYearlyVolume: 10000,
    });
    expect(r.signals.volumeScore).toBeCloseTo(0.1, 2);
  });

  it('recomendaciones específicas según señales', () => {
    const invs = [
      baseInv({ paidAt: '2026-03-15' }), // 28 días tarde
      baseInv({ issueDate: '2026-02-15', dueDate: '2026-03-15', paidAt: '2026-04-15' }), // tarde
    ];
    const r = computeClientHealth({
      clientId: 'c',
      clientName: 'X',
      invoices: invs,
    });
    expect(r.recommendations.some((x) => x.includes('retraso'))).toBe(true);
  });

  it('score nunca <0 ni >100', () => {
    const worst: ClientHealthInput = {
      clientId: 'c',
      clientName: 'worst',
      invoices: Array.from({ length: 10 }, () =>
        baseInv({ badDebt: true, paidAt: null, hadDispute: true }),
      ),
    };
    const r = computeClientHealth(worst);
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
  });
});
