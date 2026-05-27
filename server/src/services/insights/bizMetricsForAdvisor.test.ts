import { describe, it, expect } from 'vitest';
import {
  computeBizMetrics,
  mrrTimeSeries,
  type SubscriptionSnapshot,
} from './bizMetricsForAdvisor.js';

const sub = (overrides: Partial<SubscriptionSnapshot>): SubscriptionSnapshot => ({
  accountId: `a_${Math.random().toString(36).slice(2, 8)}`,
  status: 'ACTIVE',
  monthlyAmount: 19.9,
  startedAt: '2026-01-01',
  ...overrides,
});

describe('computeBizMetrics — periodo simple', () => {
  it('cero subs → todos los KPIs en 0', () => {
    const r = computeBizMetrics({
      subscriptions: [],
      period: { from: '2026-05-01', to: '2026-05-31' },
    });
    expect(r.mrr).toBe(0);
    expect(r.arr).toBe(0);
    expect(r.activeAtEnd).toBe(0);
    expect(r.churnRate).toBe(0);
  });

  it('3 activas al cierre → MRR = suma cuotas', () => {
    const subs = [
      sub({ accountId: '1', monthlyAmount: 10, startedAt: '2026-01-01' }),
      sub({ accountId: '2', monthlyAmount: 20, startedAt: '2026-02-01' }),
      sub({ accountId: '3', monthlyAmount: 30, startedAt: '2026-03-01' }),
    ];
    const r = computeBizMetrics({
      subscriptions: subs,
      period: { from: '2026-05-01', to: '2026-05-31' },
    });
    expect(r.mrr).toBe(60);
    expect(r.arr).toBe(720);
    expect(r.activeAtEnd).toBe(3);
    expect(r.arpa).toBe(20);
  });

  it('nueva cuenta en el periodo cuenta como newAccount', () => {
    const subs = [
      sub({ accountId: '1', startedAt: '2026-01-01' }),
      sub({ accountId: '2', startedAt: '2026-05-15' }),
    ];
    const r = computeBizMetrics({
      subscriptions: subs,
      period: { from: '2026-05-01', to: '2026-05-31' },
    });
    expect(r.newAccounts).toBe(1);
  });

  it('cancelación en periodo = churn', () => {
    const subs = [
      sub({
        accountId: '1',
        status: 'CANCELED',
        startedAt: '2026-01-01',
        canceledAt: '2026-05-15',
      }),
      sub({ accountId: '2', startedAt: '2026-01-01' }),
    ];
    const r = computeBizMetrics({
      subscriptions: subs,
      period: { from: '2026-05-01', to: '2026-05-31' },
    });
    expect(r.churnedAccounts).toBe(1);
    expect(r.activeAtStart).toBe(2); // ambos activos día 30-abr
    expect(r.activeAtEnd).toBe(1);
    expect(r.churnRate).toBeCloseTo(0.5, 2);
  });

  it('cancelación fuera del periodo no es churn', () => {
    const subs = [
      sub({
        accountId: '1',
        status: 'CANCELED',
        startedAt: '2026-01-01',
        canceledAt: '2026-03-15',
      }),
    ];
    const r = computeBizMetrics({
      subscriptions: subs,
      period: { from: '2026-05-01', to: '2026-05-31' },
    });
    expect(r.churnedAccounts).toBe(0);
  });

  it('LTV = ARPA / churnRate', () => {
    const subs = [
      sub({
        accountId: '1',
        status: 'CANCELED',
        startedAt: '2026-01-01',
        canceledAt: '2026-05-15',
        monthlyAmount: 20,
      }),
      sub({ accountId: '2', startedAt: '2026-01-01', monthlyAmount: 20 }),
    ];
    const r = computeBizMetrics({
      subscriptions: subs,
      period: { from: '2026-05-01', to: '2026-05-31' },
    });
    // arpa = 20, churn 0.5 → LTV = 40
    expect(r.ltv).toBe(40);
  });

  it('LTV = Infinity si churn = 0', () => {
    const subs = [sub({ accountId: '1', startedAt: '2026-01-01' })];
    const r = computeBizMetrics({
      subscriptions: subs,
      period: { from: '2026-05-01', to: '2026-05-31' },
    });
    expect(r.ltv).toBe(Infinity);
  });

  it('cacPaybackMonths = CAC / ARPA cuando se proporciona', () => {
    const subs = [sub({ accountId: '1', startedAt: '2026-01-01', monthlyAmount: 30 })];
    const r = computeBizMetrics({
      subscriptions: subs,
      period: { from: '2026-05-01', to: '2026-05-31' },
      cac: 90,
    });
    expect(r.cacPaybackMonths).toBe(3);
  });

  it('cacPaybackMonths null si no se proporciona CAC', () => {
    const subs = [sub({ accountId: '1', startedAt: '2026-01-01' })];
    const r = computeBizMetrics({
      subscriptions: subs,
      period: { from: '2026-05-01', to: '2026-05-31' },
    });
    expect(r.cacPaybackMonths).toBeNull();
  });

  it('quickRatio > 1 si crecemos', () => {
    const subs = [
      sub({ accountId: 'new', startedAt: '2026-05-10', monthlyAmount: 20 }),
      sub({ accountId: 'new2', startedAt: '2026-05-15', monthlyAmount: 30 }),
      sub({
        accountId: 'lost',
        status: 'CANCELED',
        startedAt: '2026-01-01',
        canceledAt: '2026-05-20',
        monthlyAmount: 10,
      }),
    ];
    const r = computeBizMetrics({
      subscriptions: subs,
      period: { from: '2026-05-01', to: '2026-05-31' },
    });
    // newMrr = 50, churnedMrr = 10, ratio = 5
    expect(r.quickRatio).toBe(5);
  });
});

describe('mrrTimeSeries', () => {
  it('genera N puntos', () => {
    const subs = [sub({ startedAt: '2025-01-01' })];
    const series = mrrTimeSeries(subs, 6, '2026-05-31');
    expect(series).toHaveLength(6);
  });

  it('MRR crece cuando se añaden cuentas', () => {
    const subs = [
      sub({ accountId: '1', startedAt: '2026-01-01', monthlyAmount: 10 }),
      sub({ accountId: '2', startedAt: '2026-03-01', monthlyAmount: 20 }),
    ];
    const series = mrrTimeSeries(subs, 5, '2026-05-31');
    const firstNonZero = series.find((p) => p.mrr > 0);
    expect(firstNonZero?.mrr).toBe(10);
    expect(series[series.length - 1]!.mrr).toBe(30);
  });

  it('formato YYYY-MM', () => {
    const subs = [sub({ startedAt: '2024-01-01' })];
    const series = mrrTimeSeries(subs, 3, '2026-05-31');
    for (const p of series) {
      expect(p.month).toMatch(/^\d{4}-\d{2}$/);
    }
  });
});
