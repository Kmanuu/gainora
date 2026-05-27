import { describe, it, expect } from 'vitest';
import { optimizeIrpf } from './irpfOptimizer.js';

describe('optimizeIrpf', () => {
  it('siempre sugiere plan pensiones si no aportó', () => {
    const r = optimizeIrpf({ projectedNetIncome: 30000, today: '2026-10-15' });
    expect(r.suggestions.some((s) => s.id === 'pension-plan')).toBe(true);
  });

  it('NO sugiere pensiones si ya aportó el máximo', () => {
    const r = optimizeIrpf({
      projectedNetIncome: 30000,
      today: '2026-10-15',
      pensionPlanContribution: 1500,
    });
    expect(r.suggestions.some((s) => s.id === 'pension-plan')).toBe(false);
  });

  it('estimatedSaving usa tipo marginal', () => {
    const r = optimizeIrpf({ projectedNetIncome: 30000, today: '2026-10-15' });
    const pension = r.suggestions.find((s) => s.id === 'pension-plan')!;
    // 30000 está en tramo 30% (20.200-35.200)
    expect(pension.estimatedSaving).toBe(450); // 1500 * 0.30
  });

  it('cerca de salto de tramo → sugiere aplazar', () => {
    // 19.500 está cerca de 20.200 (frontera 24%→30%)
    const r = optimizeIrpf({ projectedNetIncome: 19500, today: '2026-10-15' });
    expect(r.suggestions.some((s) => s.id === 'defer-income')).toBe(true);
  });

  it('lejos de salto NO sugiere aplazar', () => {
    const r = optimizeIrpf({ projectedNetIncome: 25000, today: '2026-10-15' });
    expect(r.suggestions.some((s) => s.id === 'defer-income')).toBe(false);
  });

  it('donativos sugiere si <250€', () => {
    const r = optimizeIrpf({
      projectedNetIncome: 30000,
      today: '2026-10-15',
      donationsThisYear: 100,
    });
    const don = r.suggestions.find((s) => s.id === 'donations-first-tier');
    expect(don?.estimatedSaving).toBe(120); // 150 * 0.8
  });

  it('NO sugiere donativos si ya >250€', () => {
    const r = optimizeIrpf({
      projectedNetIncome: 30000,
      today: '2026-10-15',
      donationsThisYear: 300,
    });
    expect(r.suggestions.some((s) => s.id === 'donations-first-tier')).toBe(false);
  });

  it('RETA voluntaria sólo para ingresos altos', () => {
    const low = optimizeIrpf({ projectedNetIncome: 20000, today: '2026-10-15' });
    const high = optimizeIrpf({ projectedNetIncome: 60000, today: '2026-10-15' });
    expect(low.suggestions.some((s) => s.id === 'reta-voluntary')).toBe(false);
    expect(high.suggestions.some((s) => s.id === 'reta-voluntary')).toBe(true);
  });

  it('totalPotentialSaving suma todas', () => {
    const r = optimizeIrpf({ projectedNetIncome: 30000, today: '2026-10-15' });
    const sum = r.suggestions.reduce((a, s) => a + s.estimatedSaving, 0);
    expect(r.totalPotentialSaving).toBeCloseTo(sum, 2);
  });

  it('marginalRate refleja tramo', () => {
    const r = optimizeIrpf({ projectedNetIncome: 30000, today: '2026-10-15' });
    expect(r.marginalRate).toBe(0.3);
  });

  it('sugerencias ordenadas por estimatedSaving desc', () => {
    const r = optimizeIrpf({ projectedNetIncome: 50000, today: '2026-10-15' });
    for (let i = 1; i < r.suggestions.length; i++) {
      expect(r.suggestions[i - 1]!.estimatedSaving >= r.suggestions[i]!.estimatedSaving).toBe(true);
    }
  });
});
