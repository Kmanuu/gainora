import { describe, it, expect } from 'vitest';
import { detectSeasonality, type MonthlyHistoryEntry } from './seasonalityDetector.js';

describe('detectSeasonality', () => {
  it('vacío → coeficientes neutros 1.0', () => {
    const r = detectSeasonality([]);
    expect(r.monthlyCoefficients.every((c) => c === 1)).toBe(true);
    expect(r.hasReliableSignal).toBe(false);
  });

  it('un año uniforme → todos 1.0', () => {
    const history: MonthlyHistoryEntry[] = Array.from({ length: 12 }, (_, i) => ({
      yearMonth: `2025-${String(i + 1).padStart(2, '0')}`,
      revenue: 1000,
    }));
    const r = detectSeasonality(history);
    expect(r.hasReliableSignal).toBe(true);
    expect(r.monthlyCoefficients.every((c) => Math.abs(c - 1) < 0.01)).toBe(true);
  });

  it('Q4 grande → coeficientes Q4 > 1', () => {
    const history: MonthlyHistoryEntry[] = [];
    for (let i = 1; i <= 12; i++) {
      history.push({
        yearMonth: `2025-${String(i).padStart(2, '0')}`,
        revenue: i >= 10 ? 3000 : 1000,
      });
    }
    const r = detectSeasonality(history);
    expect(r.quarterlyCoefficients[3]!).toBeGreaterThan(1);
    expect(r.peakMonth).toBeGreaterThanOrEqual(10);
  });

  it('peakMonth y troughMonth correctos', () => {
    const history: MonthlyHistoryEntry[] = [];
    for (let i = 1; i <= 12; i++) {
      history.push({
        yearMonth: `2025-${String(i).padStart(2, '0')}`,
        revenue: i === 6 ? 5000 : i === 8 ? 200 : 1000,
      });
    }
    const r = detectSeasonality(history);
    expect(r.peakMonth).toBe(6);
    expect(r.troughMonth).toBe(8);
  });

  it('menos de 12 meses → hasReliableSignal=false', () => {
    const history: MonthlyHistoryEntry[] = [
      { yearMonth: '2025-01', revenue: 1000 },
      { yearMonth: '2025-02', revenue: 1200 },
    ];
    const r = detectSeasonality(history);
    expect(r.hasReliableSignal).toBe(false);
  });

  it('humanMessage menciona pico y valle si fiable', () => {
    const history: MonthlyHistoryEntry[] = Array.from({ length: 12 }, (_, i) => ({
      yearMonth: `2025-${String(i + 1).padStart(2, '0')}`,
      revenue: i === 11 ? 5000 : 1000,
    }));
    const r = detectSeasonality(history);
    expect(r.humanMessage).toContain('Pico');
  });

  it('multi-año combina', () => {
    const history: MonthlyHistoryEntry[] = [];
    for (const year of [2024, 2025]) {
      for (let i = 1; i <= 12; i++) {
        history.push({ yearMonth: `${year}-${String(i).padStart(2, '0')}`, revenue: 1000 });
      }
    }
    const r = detectSeasonality(history);
    expect(r.hasReliableSignal).toBe(true);
  });
});
