import { describe, it, expect } from 'vitest';
import {
  computeProjectProfitability,
  type ProjectProfitabilityInput,
} from './projectProfitability.js';

const base: ProjectProfitabilityInput = {
  projectId: 'p1',
  projectName: 'Web Acme',
  clientName: 'Acme',
  invoices: [
    { amount: 3000, date: '2026-04-15' },
    { amount: 2000, date: '2026-05-15' },
  ],
  timeEntries: [
    { minutes: 60 * 30, internalCostPerHour: 25 }, // 30h
    { minutes: 60 * 10, internalCostPerHour: 25 }, // 10h
  ],
  directExpenses: [{ description: 'Subcontrata diseño', amount: 500, date: '2026-04-01' }],
};

describe('computeProjectProfitability', () => {
  it('calcula revenue, coste, profit', () => {
    const r = computeProjectProfitability(base);
    expect(r.revenue).toBe(5000);
    expect(r.laborCost).toBe(1000); // 40h × 25
    expect(r.directExpensesCost).toBe(500);
    expect(r.totalCost).toBe(1500);
    expect(r.profit).toBe(3500);
    expect(r.marginPercent).toBe(70);
    expect(r.status).toBe('PROFITABLE');
  });

  it('hoursActual y effectiveHourlyRate', () => {
    const r = computeProjectProfitability(base);
    expect(r.hoursActual).toBe(40);
    expect(r.effectiveHourlyRate).toBe(125); // 5000 / 40
  });

  it('LOSS si profit negativo', () => {
    const r = computeProjectProfitability({
      ...base,
      invoices: [{ amount: 500, date: '2026-04-15' }],
    });
    expect(r.status).toBe('LOSS');
    expect(r.alerts.some((a) => a.includes('Pérdida'))).toBe(true);
  });

  it('BREAK_EVEN si margen <5%', () => {
    const r = computeProjectProfitability({
      ...base,
      invoices: [{ amount: 1510, date: '2026-04-15' }],
    });
    expect(r.status).toBe('BREAK_EVEN');
  });

  it('NO_DATA si todo vacío', () => {
    const r = computeProjectProfitability({
      projectId: 'p',
      projectName: 'P',
      clientName: 'C',
      invoices: [],
      timeEntries: [],
      directExpenses: [],
    });
    expect(r.status).toBe('NO_DATA');
  });

  it('hoursOverrun si sobrepasa budget', () => {
    const r = computeProjectProfitability({ ...base, budgetedHours: 30 });
    expect(r.hoursOverrun).toBe(10);
    expect(r.alerts.some((a) => a.includes('Sobrepasado'))).toBe(true);
  });

  it('hoursOverrun 0 si dentro del budget', () => {
    const r = computeProjectProfitability({ ...base, budgetedHours: 50 });
    expect(r.hoursOverrun).toBe(0);
  });

  it('alerta tarifa baja si effective ≈ cost', () => {
    const r = computeProjectProfitability({
      ...base,
      invoices: [{ amount: 1100, date: '2026-04-15' }], // 27.50/h vs cost 25/h
    });
    expect(r.alerts.some((a) => a.includes('tarifa'))).toBe(true);
  });
});
