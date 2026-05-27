import { describe, it, expect } from 'vitest';
import { detectInactivity } from './inactivityDetector.js';

describe('detectInactivity', () => {
  const TODAY = '2026-05-25';

  it('cliente activo (<30 días) no aparece', () => {
    const r = detectInactivity({
      today: TODAY,
      sources: [{ id: 'a', name: 'Acme', lastActivityDate: '2026-05-15', kind: 'CLIENT' }],
    });
    expect(r).toHaveLength(0);
  });

  it('cliente 35 días → WARNING', () => {
    const r = detectInactivity({
      today: TODAY,
      sources: [{ id: 'a', name: 'Acme', lastActivityDate: '2026-04-20', kind: 'CLIENT' }],
    });
    expect(r).toHaveLength(1);
    expect(r[0]!.severity).toBe('WARNING');
  });

  it('cliente 100 días → DANGER', () => {
    const r = detectInactivity({
      today: TODAY,
      sources: [{ id: 'a', name: 'Acme', lastActivityDate: '2026-02-14', kind: 'CLIENT' }],
    });
    expect(r[0]!.severity).toBe('DANGER');
  });

  it('lastActivityDate null → DANGER infinity', () => {
    const r = detectInactivity({
      today: TODAY,
      sources: [{ id: 'a', name: 'Acme', lastActivityDate: null, kind: 'CLIENT' }],
    });
    expect(r[0]!.severity).toBe('DANGER');
    expect(r[0]!.daysInactive).toBe(Infinity);
  });

  it('umbrales configurables', () => {
    const r = detectInactivity({
      today: TODAY,
      warningDays: 7,
      dangerDays: 30,
      sources: [{ id: 'a', name: 'X', lastActivityDate: '2026-05-15', kind: 'CLIENT' }],
    });
    expect(r).toHaveLength(1);
    expect(r[0]!.severity).toBe('WARNING');
  });

  it('ordenado por daysInactive desc', () => {
    const r = detectInactivity({
      today: TODAY,
      sources: [
        { id: '1', name: 'A', lastActivityDate: '2026-04-20', kind: 'CLIENT' }, // 35d
        { id: '2', name: 'B', lastActivityDate: '2026-01-01', kind: 'CLIENT' }, // 144d
      ],
    });
    expect(r[0]!.id).toBe('2');
    expect(r[1]!.id).toBe('1');
  });

  it('suggestion adaptada a kind', () => {
    const r = detectInactivity({
      today: TODAY,
      sources: [{ id: 'p1', name: 'Web', lastActivityDate: '2026-04-15', kind: 'PROJECT' }],
    });
    expect(r[0]!.suggestion.toLowerCase()).toContain('movimiento');
  });
});
