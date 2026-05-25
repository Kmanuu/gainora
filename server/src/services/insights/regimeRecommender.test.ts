import { describe, it, expect } from 'vitest';
import { recommendRegime, type RegimeInput } from './regimeRecommender';

function input(overrides: Partial<RegimeInput> = {}): RegimeInput {
  return {
    annualRevenue: 50000,
    marginPct: 50,
    cnaeCode: '6201',
    activityType: 'servicios-profesionales',
    sellsToConsumers: false,
    hasEmployees: false,
    wantsRealExpenseDeduction: true,
    ...overrides,
  };
}

describe('recommendRegime', () => {
  it('servicios profesionales → estimación directa simplificada', () => {
    const r = recommendRegime(input());
    expect(r.recommended).toBe('estimacion-directa-simplificada');
    expect(r.confidence).toBeGreaterThanOrEqual(70);
  });

  it('comercio minorista B2C sin empleados → recargo equivalencia', () => {
    const r = recommendRegime(
      input({
        activityType: 'comercio-minorista',
        sellsToConsumers: true,
        cnaeCode: '4711',
      }),
    );
    expect(r.recommended).toBe('recargo-equivalencia');
  });

  it('comercio con empleados NO va a recargo equivalencia', () => {
    const r = recommendRegime(
      input({
        activityType: 'comercio-minorista',
        sellsToConsumers: true,
        cnaeCode: '4711',
        hasEmployees: true,
      }),
    );
    expect(r.recommended).not.toBe('recargo-equivalencia');
  });

  it('hostelería pequeña sin querer deducir gastos reales → módulos', () => {
    const r = recommendRegime(
      input({
        activityType: 'hosteleria',
        cnaeCode: '5610',
        annualRevenue: 100000,
        wantsRealExpenseDeduction: false,
      }),
    );
    expect(r.recommended).toBe('modulos');
  });

  it('facturación >600k → estimación directa NORMAL', () => {
    const r = recommendRegime(input({ annualRevenue: 800000 }));
    expect(r.recommended).toBe('estimacion-directa-normal');
  });

  it('tiene empleados → estimación directa NORMAL', () => {
    const r = recommendRegime(input({ hasEmployees: true }));
    expect(r.recommended).toBe('estimacion-directa-normal');
  });

  it('cada recomendación tiene pros y cons', () => {
    const r = recommendRegime(input());
    expect(r.pros.length).toBeGreaterThan(0);
    expect(r.cons.length).toBeGreaterThan(0);
  });

  it('cada recomendación cita norma', () => {
    const r = recommendRegime(input());
    expect(r.reference).toContain('Art.');
  });

  it('módulos eligible con CNAE comercio dispara alternativa', () => {
    const r = recommendRegime(input({ cnaeCode: '4711', activityType: 'otros' }));
    expect(r.alternatives.some((a) => a.regime === 'modulos')).toBe(true);
  });

  it('CNAE NO eligible para módulos → sin alternativa módulos', () => {
    const r = recommendRegime(input({ cnaeCode: '6201' }));
    expect(r.alternatives.some((a) => a.regime === 'modulos')).toBe(false);
  });
});
