import { describe, it, expect } from 'vitest';
import { buildExecutiveSummary } from './executiveSummary.js';

describe('buildExecutiveSummary', () => {
  it('todo bien → EXCELLENT', () => {
    const r = buildExecutiveSummary({
      reportDate: '2026-05-25',
      mrr: 5000,
      arr: 60000,
      cashAt30: 15000,
      cashAtRisk: false,
      topAlerts: [],
      aeatScoreOverall: 95,
    });
    expect(r.tone).toBe('EXCELLENT');
    expect(r.overallHealthScore).toBeGreaterThanOrEqual(85);
  });

  it('múltiples criticals + AEAT bajo → CRITICAL', () => {
    const r = buildExecutiveSummary({
      reportDate: '2026-05-25',
      mrr: 5000,
      arr: 60000,
      cashAt30: 5000,
      cashAtRisk: true,
      topAlerts: [
        { kind: 'CASHFLOW', title: 'Riesgo descubierto', urgency: 'CRITICAL' },
        { kind: 'RENEWAL', title: 'Acme vence en 5d', urgency: 'CRITICAL' },
        { kind: 'AEAT', title: 'X', urgency: 'CRITICAL' },
      ],
      aeatScoreOverall: 30,
    });
    expect(r.tone).toBe('CRITICAL');
    expect(r.overallHealthScore).toBeLessThan(40);
  });

  it('kpis incluye MRR/ARR', () => {
    const r = buildExecutiveSummary({
      reportDate: '2026-05-25',
      mrr: 1000,
      arr: 12000,
      cashAt30: 5000,
      cashAtRisk: false,
      topAlerts: [],
      aeatScoreOverall: 80,
    });
    expect(r.kpis.find((k) => k.label === 'MRR')).toBeDefined();
    expect(r.kpis.find((k) => k.label === 'ARR')).toBeDefined();
  });

  it('headline refleja tono', () => {
    const ok = buildExecutiveSummary({
      reportDate: '2026-05-25',
      mrr: 1000,
      arr: 12000,
      cashAt30: 5000,
      cashAtRisk: false,
      topAlerts: [],
      aeatScoreOverall: 95,
    });
    expect(ok.headline).toContain('🟢');

    const bad = buildExecutiveSummary({
      reportDate: '2026-05-25',
      mrr: 1000,
      arr: 12000,
      cashAt30: 5000,
      cashAtRisk: true,
      topAlerts: [
        { kind: 'CASHFLOW', title: 'X', urgency: 'CRITICAL' },
        { kind: 'CASHFLOW', title: 'Y', urgency: 'CRITICAL' },
        { kind: 'CASHFLOW', title: 'Z', urgency: 'CRITICAL' },
      ],
      aeatScoreOverall: 50,
    });
    expect(bad.headline).toContain('🔴');
  });

  it('recomendación de upgrade', () => {
    const r = buildExecutiveSummary({
      reportDate: '2026-05-25',
      mrr: 1000,
      arr: 12000,
      cashAt30: 5000,
      cashAtRisk: false,
      topAlerts: [],
      aeatScoreOverall: 90,
      recommendedPlanAction: 'UPGRADE',
    });
    expect(r.recommendations.some((rec) => rec.toLowerCase().includes('upgrade'))).toBe(true);
  });

  it('cashAtRisk añade recomendación', () => {
    const r = buildExecutiveSummary({
      reportDate: '2026-05-25',
      mrr: 1000,
      arr: 12000,
      cashAt30: 100,
      cashAtRisk: true,
      topAlerts: [],
      aeatScoreOverall: 80,
    });
    expect(r.recommendations.some((rec) => rec.toLowerCase().includes('cobros'))).toBe(true);
  });
});
