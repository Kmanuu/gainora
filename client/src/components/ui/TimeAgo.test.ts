import { describe, it, expect } from 'vitest';
import { formatRelative } from './TimeAgo';

const NOW = new Date('2026-05-25T12:00:00Z');

describe('formatRelative — pasado', () => {
  it('hace 5 segundos → ahora mismo', () => {
    const d = new Date(NOW.getTime() - 5_000);
    expect(formatRelative(d, NOW)).toBe('ahora mismo');
  });

  it('hace 45 segundos', () => {
    const d = new Date(NOW.getTime() - 45_000);
    expect(formatRelative(d, NOW)).toMatch(/hace \d+ segundos/);
  });

  it('hace 5 minutos', () => {
    const d = new Date(NOW.getTime() - 5 * 60_000);
    expect(formatRelative(d, NOW)).toBe('hace 5 minutos');
  });

  it('hace 1 minuto (singular)', () => {
    const d = new Date(NOW.getTime() - 60_000);
    expect(formatRelative(d, NOW)).toBe('hace 1 minuto');
  });

  it('hace 3 horas', () => {
    const d = new Date(NOW.getTime() - 3 * 3600_000);
    expect(formatRelative(d, NOW)).toBe('hace 3 horas');
  });

  it('hace 1 hora (singular)', () => {
    const d = new Date(NOW.getTime() - 3600_000);
    expect(formatRelative(d, NOW)).toBe('hace 1 hora');
  });

  it('hace 1 día → ayer', () => {
    const d = new Date(NOW.getTime() - 24 * 3600_000);
    expect(formatRelative(d, NOW)).toBe('ayer');
  });

  it('hace 5 días', () => {
    const d = new Date(NOW.getTime() - 5 * 24 * 3600_000);
    expect(formatRelative(d, NOW)).toBe('hace 5 días');
  });

  it('hace 2 meses', () => {
    const d = new Date(NOW.getTime() - 60 * 24 * 3600_000);
    expect(formatRelative(d, NOW)).toBe('hace 2 meses');
  });

  it('hace 1 año', () => {
    const d = new Date(NOW.getTime() - 365 * 24 * 3600_000);
    expect(formatRelative(d, NOW)).toBe('hace 1 año');
  });

  it('hace 3 años', () => {
    const d = new Date(NOW.getTime() - 3 * 365 * 24 * 3600_000);
    expect(formatRelative(d, NOW)).toBe('hace 3 años');
  });
});

describe('formatRelative — futuro', () => {
  it('en 5 minutos', () => {
    const d = new Date(NOW.getTime() + 5 * 60_000);
    expect(formatRelative(d, NOW)).toBe('en 5 minutos');
  });

  it('en 1 día → mañana', () => {
    const d = new Date(NOW.getTime() + 24 * 3600_000);
    expect(formatRelative(d, NOW)).toBe('mañana');
  });

  it('en 5 días', () => {
    const d = new Date(NOW.getTime() + 5 * 24 * 3600_000);
    expect(formatRelative(d, NOW)).toBe('en 5 días');
  });

  it('en 1 año', () => {
    const d = new Date(NOW.getTime() + 365 * 24 * 3600_000);
    expect(formatRelative(d, NOW)).toBe('en 1 año');
  });
});
