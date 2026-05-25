import { describe, it, expect } from 'vitest';
import {
  buildBenchmarkBucket,
  compareUserToBucket,
  KAnonymityError,
  K_ANONYMITY_MIN,
  type BenchmarkBucket,
} from './sectorBenchmark';

function members(n: number, baseIncome = 30000) {
  return Array.from({ length: n }, (_, i) => ({
    annualIncome: baseIncome + i * 5000,
    marginPct: 30 + i,
    clientCount: 5 + i,
  }));
}

describe('buildBenchmarkBucket', () => {
  it('lanza si < K_ANONYMITY_MIN', () => {
    expect(() => buildBenchmarkBucket({ sectorCode: '62', members: members(4) })).toThrow(
      KAnonymityError,
    );
  });

  it('K_ANONYMITY_MIN es 5', () => {
    expect(K_ANONYMITY_MIN).toBe(5);
  });

  it('calcula medianas con >=5 miembros', () => {
    const b = buildBenchmarkBucket({ sectorCode: '62', members: members(5) });
    expect(b.count).toBe(5);
    expect(b.medianAnnualIncome).toBeGreaterThan(0);
  });

  it('p25 <= median <= p75', () => {
    const b = buildBenchmarkBucket({ sectorCode: '62', members: members(10) });
    expect(b.p25AnnualIncome).toBeLessThanOrEqual(b.medianAnnualIncome);
    expect(b.medianAnnualIncome).toBeLessThanOrEqual(b.p75AnnualIncome);
  });
});

describe('compareUserToBucket', () => {
  const BUCKET: BenchmarkBucket = {
    sectorCode: '62',
    count: 100,
    medianAnnualIncome: 40000,
    p25AnnualIncome: 25000,
    p75AnnualIncome: 60000,
    medianMarginPct: 35,
    medianClientCount: 12,
  };

  it('top 25% recibe sugerencia subir tarifas', () => {
    const r = compareUserToBucket({
      myAnnualIncome: 80000,
      myMarginPct: 40,
      myClientCount: 15,
      bucket: BUCKET,
    });
    expect(r.myPercentile).toBeGreaterThanOrEqual(75);
    expect(r.suggestions.some((s) => s.toLowerCase().includes('subir tarifas'))).toBe(true);
  });

  it('bottom 25% recibe consejo de revisar tarifas', () => {
    const r = compareUserToBucket({
      myAnnualIncome: 15000,
      myMarginPct: 30,
      myClientCount: 3,
      bucket: BUCKET,
    });
    expect(r.myPercentile).toBeLessThanOrEqual(25);
    expect(r.humanMessage.toLowerCase()).toContain('bottom');
    expect(r.suggestions.length).toBeGreaterThan(0);
  });

  it('margen bajo dispara sugerencia', () => {
    const r = compareUserToBucket({
      myAnnualIncome: 40000,
      myMarginPct: 20, // 15 puntos por debajo
      myClientCount: 12,
      bucket: BUCKET,
    });
    expect(r.suggestions.some((s) => s.toLowerCase().includes('margen'))).toBe(true);
  });

  it('pocos clientes dispara sugerencia', () => {
    const r = compareUserToBucket({
      myAnnualIncome: 40000,
      myMarginPct: 35,
      myClientCount: 3, // muy por debajo de 12
      bucket: BUCKET,
    });
    expect(r.suggestions.some((s) => s.toLowerCase().includes('diversificar'))).toBe(true);
  });

  it('mediana exacta → percentile 50', () => {
    const r = compareUserToBucket({
      myAnnualIncome: 40000,
      myMarginPct: 35,
      myClientCount: 12,
      bucket: BUCKET,
    });
    expect(r.myPercentile).toBe(50);
  });

  it('humanMessage cita CNAE', () => {
    const r = compareUserToBucket({
      myAnnualIncome: 70000,
      myMarginPct: 35,
      myClientCount: 12,
      bucket: BUCKET,
    });
    expect(r.humanMessage).toContain('62');
  });
});
