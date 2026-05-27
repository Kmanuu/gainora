import { describe, it, expect } from 'vitest';
import { computeExportProgress } from './exportProgressTracker.js';

describe('computeExportProgress', () => {
  it('percent calcula sobre total', () => {
    const r = computeExportProgress({
      exportId: 'e1',
      totalItems: 100,
      processedItems: 25,
      stage: 'GENERATING_FILES',
      startedAt: '2026-05-25T10:00:00Z',
      now: '2026-05-25T10:00:25Z',
    });
    expect(r.percent).toBe(25);
  });

  it('itemsPerSecond calcula tasa', () => {
    const r = computeExportProgress({
      exportId: 'e1',
      totalItems: 100,
      processedItems: 50,
      stage: 'GENERATING_FILES',
      startedAt: '2026-05-25T10:00:00Z',
      now: '2026-05-25T10:00:10Z',
    });
    expect(r.itemsPerSecond).toBe(5);
  });

  it('etaSeconds estimado por tasa', () => {
    const r = computeExportProgress({
      exportId: 'e1',
      totalItems: 100,
      processedItems: 50,
      stage: 'GENERATING_FILES',
      startedAt: '2026-05-25T10:00:00Z',
      now: '2026-05-25T10:00:10Z',
    });
    expect(r.etaSeconds).toBe(10);
  });

  it('etaSeconds null si processed = total', () => {
    const r = computeExportProgress({
      exportId: 'e1',
      totalItems: 100,
      processedItems: 100,
      stage: 'DONE',
      startedAt: '2026-05-25T10:00:00Z',
      now: '2026-05-25T10:00:30Z',
    });
    expect(r.etaSeconds).toBeNull();
  });

  it('DONE → isComplete true y mensaje completado', () => {
    const r = computeExportProgress({
      exportId: 'e1',
      totalItems: 100,
      processedItems: 100,
      stage: 'DONE',
      startedAt: '2026-05-25T10:00:00Z',
      now: '2026-05-25T10:01:30Z',
    });
    expect(r.isComplete).toBe(true);
    expect(r.humanMessage).toContain('completado');
  });

  it('FAILED → isFailed true', () => {
    const r = computeExportProgress({
      exportId: 'e1',
      totalItems: 100,
      processedItems: 30,
      stage: 'FAILED',
      startedAt: '2026-05-25T10:00:00Z',
      now: '2026-05-25T10:00:30Z',
      errorMessage: 'Timeout de S3',
    });
    expect(r.isFailed).toBe(true);
    expect(r.humanMessage).toContain('Timeout');
  });

  it('totalItems 0 → percent 0', () => {
    const r = computeExportProgress({
      exportId: 'e1',
      totalItems: 0,
      processedItems: 0,
      stage: 'PENDING',
      startedAt: '2026-05-25T10:00:00Z',
      now: '2026-05-25T10:00:00Z',
    });
    expect(r.percent).toBe(0);
  });

  it('etaHuman formato humano', () => {
    const r = computeExportProgress({
      exportId: 'e1',
      totalItems: 100,
      processedItems: 10,
      stage: 'COLLECTING_DATA',
      startedAt: '2026-05-25T10:00:00Z',
      now: '2026-05-25T10:01:00Z',
    });
    // 10 items en 60s = 0.17/s, 90 restantes ≈ 540s → "9 min"
    expect(r.etaHuman).toContain('min');
  });
});
