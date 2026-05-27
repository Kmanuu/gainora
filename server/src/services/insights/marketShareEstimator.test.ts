import { describe, it, expect } from 'vitest';
import { estimateMarketShare } from './marketShareEstimator.js';

describe('estimateMarketShare', () => {
  it('Gainora pequeño → posición última', () => {
    const r = estimateMarketShare({ gainoraMRR: 50_000 });
    expect(r.position).toBeGreaterThan(1);
    expect(r.gapToNext).not.toBeNull();
  });

  it('Gainora dominante → líder', () => {
    const r = estimateMarketShare({ gainoraMRR: 10_000_000 });
    expect(r.position).toBe(1);
    expect(r.humanMessage).toContain('líder');
  });

  it('shares suman ~100%', () => {
    const r = estimateMarketShare({ gainoraMRR: 100_000 });
    const sum = r.shares.reduce((a, s) => a + s.sharePercent, 0);
    expect(sum).toBeCloseTo(100, 0);
  });

  it('Gainora aparece en shares', () => {
    const r = estimateMarketShare({ gainoraMRR: 100_000 });
    expect(r.shares.find((s) => s.competitor === 'GAINORA')).toBeDefined();
  });

  it('shares ordenadas por mrr desc', () => {
    const r = estimateMarketShare({ gainoraMRR: 100_000 });
    for (let i = 1; i < r.shares.length; i++) {
      expect(r.shares[i - 1]!.mrr >= r.shares[i]!.mrr).toBe(true);
    }
  });

  it('competitorMRRs custom sobrescribe', () => {
    const r = estimateMarketShare({
      gainoraMRR: 100_000,
      competitorMRRs: { HOLDED: 50_000 },
    });
    const holded = r.shares.find((s) => s.competitor === 'HOLDED')!;
    expect(holded.mrr).toBe(50_000);
  });
});
