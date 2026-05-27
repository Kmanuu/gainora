import { describe, it, expect } from 'vitest';
import { compareSectorBenchmark, listSectors, getSectorBenchmark } from './sectorBenchmarkLite.js';

describe('compareSectorBenchmark', () => {
  it('top 25% si revenue > p75', () => {
    const r = compareSectorBenchmark({
      sector: 'CONSULTING_IT',
      myAnnualRevenue: 80000,
      myAnnualExpenses: 9000,
    });
    expect(r.band).toBe('TOP_25');
    expect(r.myPercentile).toBeGreaterThanOrEqual(75);
  });

  it('bottom 25% si revenue < p25', () => {
    const r = compareSectorBenchmark({
      sector: 'CONSULTING_IT',
      myAnnualRevenue: 20000,
      myAnnualExpenses: 3000,
    });
    expect(r.band).toBe('BOTTOM_25');
  });

  it('middle si revenue entre p25 y p75', () => {
    const r = compareSectorBenchmark({
      sector: 'CONSULTING_IT',
      myAnnualRevenue: 48000,
      myAnnualExpenses: 6000,
    });
    expect(r.band).toBe('MIDDLE');
  });

  it('expenseRatio mejor que sector', () => {
    const r = compareSectorBenchmark({
      sector: 'CONSULTING_IT', // typical 12%
      myAnnualRevenue: 50000,
      myAnnualExpenses: 2000, // 4%
    });
    expect(r.expenseRatioBand).toBe('BETTER');
  });

  it('expenseRatio peor que sector', () => {
    const r = compareSectorBenchmark({
      sector: 'CONSULTING_IT',
      myAnnualRevenue: 50000,
      myAnnualExpenses: 25000, // 50%
    });
    expect(r.expenseRatioBand).toBe('WORSE');
  });

  it('dsoBand sólo si se proporciona DSO', () => {
    const r = compareSectorBenchmark({
      sector: 'LAW',
      myAnnualRevenue: 50000,
      myAnnualExpenses: 10000,
    });
    expect(r.dsoBand).toBeUndefined();
  });

  it('dso mejor que sector', () => {
    const r = compareSectorBenchmark({
      sector: 'LAW', // typical 45 días
      myAnnualRevenue: 50000,
      myAnnualExpenses: 10000,
      myDso: 20,
    });
    expect(r.dsoBand).toBe('BETTER');
  });

  it('humanMessage describe banda', () => {
    const top = compareSectorBenchmark({
      sector: 'CONSULTING_IT',
      myAnnualRevenue: 100000,
      myAnnualExpenses: 8000,
    });
    expect(top.humanMessage).toContain('Top 25%');
  });

  it('listSectors no vacío', () => {
    expect(listSectors().length).toBeGreaterThanOrEqual(10);
  });

  it('getSectorBenchmark devuelve datos', () => {
    const bench = getSectorBenchmark('PSYCHOLOGY');
    expect(bench.medianAnnualRevenue).toBeGreaterThan(0);
  });
});
