import { describe, it, expect } from 'vitest';
import { classifyLifecycle } from './clientLifecycleStage.js';

describe('classifyLifecycle', () => {
  it('sin facturas → PROSPECT', () => {
    const r = classifyLifecycle({
      clientId: 'a',
      clientName: 'A',
      invoices: [],
      today: '2026-05-25',
    });
    expect(r.stage).toBe('PROSPECT');
  });

  it('1 factura reciente → NEW', () => {
    const r = classifyLifecycle({
      clientId: 'a',
      clientName: 'A',
      invoices: [{ date: '2026-05-20', amount: 1000 }],
      today: '2026-05-25',
    });
    expect(r.stage).toBe('NEW');
  });

  it('facturas regulares trimestre anterior y reciente → ACTIVE', () => {
    const r = classifyLifecycle({
      clientId: 'a',
      clientName: 'A',
      invoices: [
        { date: '2026-01-15', amount: 1000 },
        { date: '2026-02-15', amount: 1000 },
        { date: '2026-03-15', amount: 1000 },
        { date: '2026-04-15', amount: 1000 },
        { date: '2026-05-15', amount: 1000 },
      ],
      today: '2026-05-25',
    });
    expect(['ACTIVE', 'GROWING']).toContain(r.stage);
  });

  it('crecimiento >20% → GROWING', () => {
    const r = classifyLifecycle({
      clientId: 'a',
      clientName: 'A',
      invoices: [
        { date: '2025-12-15', amount: 500 }, // periodo anterior
        { date: '2026-01-15', amount: 500 },
        { date: '2026-02-15', amount: 500 }, // suma anterior = 1500
        { date: '2026-04-01', amount: 1500 },
        { date: '2026-05-01', amount: 1500 }, // suma reciente = 3000 → +100%
      ],
      today: '2026-05-25',
    });
    expect(r.stage).toBe('GROWING');
    expect(r.growthRate!).toBeGreaterThan(0.2);
  });

  it('sin facturas en 90-180 días → DORMANT', () => {
    const r = classifyLifecycle({
      clientId: 'a',
      clientName: 'A',
      invoices: [
        { date: '2025-10-15', amount: 1000 },
        { date: '2026-01-15', amount: 1000 }, // hace ~130 días
      ],
      today: '2026-05-25',
    });
    expect(r.stage).toBe('DORMANT');
  });

  it('sin facturas en 180+ días → LOST', () => {
    const r = classifyLifecycle({
      clientId: 'a',
      clientName: 'A',
      invoices: [{ date: '2025-11-01', amount: 1000 }],
      today: '2026-05-25',
    });
    expect(r.stage).toBe('LOST');
  });

  it('vuelve tras inactividad → RECOVERED', () => {
    const r = classifyLifecycle({
      clientId: 'a',
      clientName: 'A',
      invoices: [
        { date: '2025-09-15', amount: 1000 },
        { date: '2025-10-15', amount: 1000 },
        // gap
        { date: '2026-04-15', amount: 1000 },
        { date: '2026-05-15', amount: 1000 },
      ],
      today: '2026-05-25',
    });
    expect(r.stage).toBe('RECOVERED');
  });

  it('totalRevenue suma todas', () => {
    const r = classifyLifecycle({
      clientId: 'a',
      clientName: 'A',
      invoices: [
        { date: '2024-01-01', amount: 100 },
        { date: '2025-01-01', amount: 200 },
        { date: '2026-05-01', amount: 300 },
      ],
      today: '2026-05-25',
    });
    expect(r.totalRevenue).toBe(600);
  });

  it('suggestion siempre presente y útil', () => {
    const r = classifyLifecycle({
      clientId: 'a',
      clientName: 'A',
      invoices: [],
      today: '2026-05-25',
    });
    expect(r.suggestion.length).toBeGreaterThan(10);
  });
});
