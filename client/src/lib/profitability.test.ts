import { describe, it, expect } from 'vitest';
import { partBreakdown, computeProjectMetrics } from './profitability';
import type { VarCost, TimeEntry } from '@/types';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeCost(overrides: Partial<VarCost> = {}): VarCost {
  return {
    id: 'c1',
    tenantId: 't1',
    projectId: null,
    contractId: null,
    issueId: null,
    name: 'Coste test',
    amount: '100',
    quantity: '1',
    priceIncludesVat: false,
    vatRate: '21',
    markupPct: null,
    date: '2026-01-01',
    category: null,
    ...overrides,
  };
}

function makeEntry(overrides: Partial<TimeEntry> = {}): TimeEntry {
  return {
    id: 'e1',
    tenantId: 't1',
    userId: 'u1',
    projectId: 'p1',
    contractId: null,
    issueId: null,
    description: null,
    startedAt: '2026-01-01T09:00:00Z',
    endedAt: '2026-01-01T10:00:00Z',
    durationMin: 60,
    isBillable: true,
    ...overrides,
  };
}

function makeProject(overrides: Record<string, unknown> = {}) {
  return {
    billingMode: 'FIXED' as const,
    budgetAmount: '1000',
    hourlyRate: '50',
    partsMarkupPct: '0',
    ...overrides,
  };
}

// ============================================================================
// partBreakdown
// ============================================================================

describe('partBreakdown', () => {
  it('precio sin IVA, IVA 21%, cantidad 1, sin markup → cálculo base', () => {
    const r = partBreakdown(makeCost({ amount: '100', vatRate: '21', quantity: '1' }));
    expect(r.netBase).toBe(100);
    expect(r.vatAmount).toBe(21);
    expect(r.realCost).toBe(121);
    expect(r.markupAmount).toBe(0);
    expect(r.clientPrice).toBe(121);
  });

  it('precio con IVA incluido (121 €) → extrae base 100 € e IVA 21 €', () => {
    // 121 PVP con IVA 21% → base = 100, IVA = 21
    const r = partBreakdown(makeCost({ amount: '121', vatRate: '21', priceIncludesVat: true }));
    expect(r.netBase).toBeCloseTo(100, 5);
    expect(r.vatAmount).toBeCloseTo(21, 5);
    expect(r.realCost).toBeCloseTo(121, 5);
  });

  it('markup 20% → clientPrice = realCost × 1.20', () => {
    const r = partBreakdown(makeCost({ amount: '100', vatRate: '0', markupPct: '20' }));
    expect(r.realCost).toBe(100);
    expect(r.markupAmount).toBe(20);
    expect(r.clientPrice).toBe(120);
  });

  it('cantidad 3 → todos los importes ×3', () => {
    const r = partBreakdown(makeCost({ amount: '10', vatRate: '21', quantity: '3' }));
    expect(r.netBase).toBe(30);
    expect(r.vatAmount).toBe(6.3);
    expect(r.realCost).toBe(36.3);
  });

  it('IVA 0% → vatAmount = 0, realCost = netBase', () => {
    const r = partBreakdown(makeCost({ amount: '200', vatRate: '0' }));
    expect(r.vatAmount).toBe(0);
    expect(r.realCost).toBe(200);
    expect(r.clientPrice).toBe(200);
  });

  it('IVA 10% (tipo reducido) → vatAmount = 10', () => {
    const r = partBreakdown(makeCost({ amount: '100', vatRate: '10' }));
    expect(r.vatAmount).toBe(10);
    expect(r.realCost).toBe(110);
  });

  it('markupPct null + defaultMarkupPct 10 → usa el default', () => {
    const r = partBreakdown(makeCost({ amount: '100', vatRate: '0', markupPct: null }), 10);
    expect(r.markupAmount).toBe(10);
    expect(r.clientPrice).toBe(110);
  });

  it('markupPct explícito sobreescribe defaultMarkupPct', () => {
    const r = partBreakdown(makeCost({ amount: '100', vatRate: '0', markupPct: '50' }), 10);
    expect(r.markupAmount).toBe(50);
    expect(r.clientPrice).toBe(150);
  });

  it('cantidad string "2" → se convierte correctamente', () => {
    const r = partBreakdown(makeCost({ amount: '50', vatRate: '21', quantity: '2' }));
    expect(r.netBase).toBe(100);
    expect(r.realCost).toBe(121);
  });

  it('resultado siempre redondeado a 2 decimales', () => {
    // 100 / 1.21 = 82.6446..., vatAmount = 82.6446 × 0.21 = 17.3553...
    const r = partBreakdown(makeCost({ amount: '100', vatRate: '21', priceIncludesVat: true }));
    expect(r.netBase).toBe(Math.round(r.netBase * 100) / 100);
    expect(r.vatAmount).toBe(Math.round(r.vatAmount * 100) / 100);
    expect(r.realCost).toBe(Math.round(r.realCost * 100) / 100);
  });
});

// ============================================================================
// computeProjectMetrics
// ============================================================================

describe('computeProjectMetrics', () => {
  it('FIXED sin horas ni costes → revenue = budget, margen = 100%', () => {
    const m = computeProjectMetrics(makeProject(), [], []);
    expect(m.revenue).toBe(1000);
    expect(m.directCost).toBe(0);
    expect(m.netMargin).toBe(1000);
    expect(m.profitabilityPct).toBe(100);
  });

  it('HOURLY, 60 min facturables, tarifa 50 → revenue = 50', () => {
    const m = computeProjectMetrics(
      makeProject({ billingMode: 'HOURLY', budgetAmount: '0', hourlyRate: '50' }),
      [makeEntry({ durationMin: 60, isBillable: true })],
      [],
    );
    expect(m.billableHours).toBe(1);
    expect(m.laborRevenue).toBe(50);
    expect(m.revenue).toBe(50);
  });

  it('HOURLY: horas NO facturables no suman a laborRevenue', () => {
    const m = computeProjectMetrics(
      makeProject({ billingMode: 'HOURLY', budgetAmount: '0', hourlyRate: '50' }),
      [
        makeEntry({ durationMin: 60, isBillable: true }),
        makeEntry({ id: 'e2', durationMin: 60, isBillable: false }),
      ],
      [],
    );
    expect(m.totalHours).toBe(2);
    expect(m.billableHours).toBe(1);
    expect(m.laborRevenue).toBe(50);
  });

  it('HYBRID → budget + horas facturables + partes', () => {
    const m = computeProjectMetrics(
      makeProject({ billingMode: 'HYBRID', budgetAmount: '500', hourlyRate: '50' }),
      [makeEntry({ durationMin: 120, isBillable: true })],
      [makeCost({ amount: '100', vatRate: '0' })],
    );
    // laborRevenue = 2h × 50 = 100; partsRevenue = 100 (sin IVA, sin markup)
    // revenue = 500 + 100 + 100 = 700
    expect(m.laborRevenue).toBe(100);
    expect(m.partsRevenue).toBe(100);
    expect(m.revenue).toBe(700);
  });

  it('SUBSCRIPTION → revenue = budget + partsRevenue', () => {
    const m = computeProjectMetrics(
      makeProject({ billingMode: 'SUBSCRIPTION', budgetAmount: '200' }),
      [],
      [makeCost({ amount: '50', vatRate: '0' })],
    );
    expect(m.revenue).toBe(250);
    // En SUBSCRIPTION, laborRevenue = 0 (igual que FIXED)
    expect(m.laborRevenue).toBe(0);
  });

  it('sin revenue (budget 0, sin horas) → profitabilityPct = 0, nunca NaN', () => {
    const m = computeProjectMetrics(
      makeProject({ billingMode: 'HOURLY', budgetAmount: '0', hourlyRate: '50' }),
      [],
      [],
    );
    expect(m.revenue).toBe(0);
    expect(m.profitabilityPct).toBe(0);
    expect(Number.isFinite(m.profitabilityPct)).toBe(true);
  });

  it('laborCost: 1h con hourlyCost=30 → laborCost=30', () => {
    const m = computeProjectMetrics(
      makeProject({ billingMode: 'FIXED', budgetAmount: '0' }),
      [makeEntry({ durationMin: 60, user: { id: 'u1', fullName: 'Ana', hourlyCost: '30' } })],
      [],
    );
    expect(m.laborCost).toBe(30);
  });

  it('laborCost: entrada sin hourlyCost → 0 (no rompe)', () => {
    const m = computeProjectMetrics(
      makeProject({ billingMode: 'FIXED', budgetAmount: '0' }),
      [makeEntry({ durationMin: 120, user: { id: 'u1', fullName: 'Ana' } })],
      [],
    );
    expect(m.laborCost).toBe(0);
  });

  it('totalHours y billableHours en horas decimales', () => {
    const m = computeProjectMetrics(
      makeProject({ billingMode: 'FIXED' }),
      [makeEntry({ durationMin: 90, isBillable: true })],
      [],
    );
    expect(m.totalHours).toBe(1.5);
    expect(m.billableHours).toBe(1.5);
  });

  it('FIXED con costes de piezas → directCost incluye partsCost, revenue incluye partsRevenue', () => {
    // 100 € × 2 ud, IVA 21% → realCost = partsCost = 242, markup 0 → partsRevenue = 242
    const m = computeProjectMetrics(
      makeProject({ billingMode: 'FIXED', budgetAmount: '500' }),
      [],
      [makeCost({ amount: '100', vatRate: '21', quantity: '2' })],
    );
    expect(m.partsCost).toBe(242);
    expect(m.partsRevenue).toBe(242);
    expect(m.directCost).toBe(242);
    // En FIXED: revenue = budget + partsRevenue = 500 + 242 = 742
    expect(m.revenue).toBe(742);
    expect(m.netMargin).toBe(742 - 242); // 500
  });
});
