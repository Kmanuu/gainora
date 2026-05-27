import { describe, it, expect } from 'vitest';
import { classifyExpense, classifyExpenses } from './expenseClassifier.js';

describe('classifyExpense — proveedores conocidos', () => {
  it('Iberdrola → SUMINISTROS', () => {
    const r = classifyExpense('IBERDROLA factura abril 2026');
    expect(r.category).toBe('SUMINISTROS');
    expect(r.highConfidence).toBe(true);
  });

  it('Movistar → SUMINISTROS', () => {
    const r = classifyExpense('Movistar Fusión 75€');
    expect(r.category).toBe('SUMINISTROS');
  });

  it('Repsol → COMBUSTIBLE', () => {
    const r = classifyExpense('Repsol gasolinera M-30');
    expect(r.category).toBe('COMBUSTIBLE');
  });

  it('Cabify → VIAJES', () => {
    const r = classifyExpense('Cabify trayecto barajas');
    expect(r.category).toBe('VIAJES');
  });

  it('Renfe → VIAJES', () => {
    expect(classifyExpense('RENFE AVE Madrid-Barcelona').category).toBe('VIAJES');
  });

  it('Booking → VIAJES', () => {
    expect(classifyExpense('Booking.com Hotel NH').category).toBe('VIAJES');
  });

  it('Mercadona → ALIMENTACION', () => {
    expect(classifyExpense('Mercadona Carrer Major').category).toBe('ALIMENTACION');
  });

  it('Google Ads → PUBLICIDAD', () => {
    expect(classifyExpense('Google Ads campaña mayo').category).toBe('PUBLICIDAD');
  });

  it('Notion → MATERIAL_OFICINA (software SaaS)', () => {
    expect(classifyExpense('Notion subscription 8 USD').category).toBe('MATERIAL_OFICINA');
  });

  it('Mapfre → SEGUROS', () => {
    expect(classifyExpense('Mapfre seguro RC profesional').category).toBe('SEGUROS');
  });

  it('Udemy → FORMACION', () => {
    expect(classifyExpense('Udemy curso react avanzado').category).toBe('FORMACION');
  });

  it('Colegio profesional → CUOTAS', () => {
    expect(classifyExpense('Colegio Oficial de Ingenieros cuota 2026').category).toBe('CUOTAS');
  });

  it('Notaría → SERVICIOS_PROFESIONALES', () => {
    expect(classifyExpense('Notaría Pérez García escritura').category).toBe(
      'SERVICIOS_PROFESIONALES',
    );
  });
});

describe('classifyExpense — reglas semánticas sin merchant', () => {
  it('"gasolina" → COMBUSTIBLE aunque no haya marca', () => {
    expect(classifyExpense('gasolina coche').category).toBe('COMBUSTIBLE');
  });
  it('"vuelo madrid" → VIAJES', () => {
    expect(classifyExpense('vuelo madrid-londres').category).toBe('VIAJES');
  });
  it('"curso" → FORMACION', () => {
    expect(classifyExpense('curso de marketing digital').category).toBe('FORMACION');
  });
});

describe('classifyExpense — score y alternativas', () => {
  it('Mercadona tiene alta confianza', () => {
    const r = classifyExpense('MERCADONA Madrid');
    expect(r.confidence).toBeGreaterThan(0.7);
    expect(r.highConfidence).toBe(true);
  });

  it('descripción vacía → OTROS confidence 0', () => {
    const r = classifyExpense('');
    expect(r.category).toBe('OTROS');
    expect(r.confidence).toBe(0);
    expect(r.highConfidence).toBe(false);
  });

  it('descripción sin match → OTROS confidence baja', () => {
    const r = classifyExpense('gasto aleatorio sin patrón conocido xyz');
    expect(r.category).toBe('OTROS');
    expect(r.highConfidence).toBe(false);
  });

  it('matchedRules registra origen', () => {
    const r = classifyExpense('Iberdrola');
    expect(r.matchedRules.length).toBeGreaterThan(0);
    expect(r.matchedRules[0]).toContain('SUMINISTROS');
  });

  it('confidence está en [0,1]', () => {
    for (const desc of ['Iberdrola Mapfre Movistar', 'mercadona', '', 'xyz']) {
      const r = classifyExpense(desc);
      expect(r.confidence).toBeGreaterThanOrEqual(0);
      expect(r.confidence).toBeLessThanOrEqual(1);
    }
  });

  it('alternatives son distintas a la principal', () => {
    const r = classifyExpense('Iberdrola Mapfre seguro');
    const all = [r.category, ...r.alternatives.map((a) => a.category)];
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('classifyExpense — robustez tildes/mayúsculas', () => {
  it('insensible a mayúsculas', () => {
    expect(classifyExpense('iberdrola').category).toBe('SUMINISTROS');
    expect(classifyExpense('IBERDROLA').category).toBe('SUMINISTROS');
  });
  it('insensible a tildes', () => {
    expect(classifyExpense('Notaría').category).toBe('SERVICIOS_PROFESIONALES');
    expect(classifyExpense('Notaria').category).toBe('SERVICIOS_PROFESIONALES');
  });
});

describe('classifyExpenses — batch', () => {
  it('procesa varios a la vez', () => {
    const rows = [
      { description: 'Mercadona', amount: 30 },
      { description: 'Repsol gasolina', amount: 50 },
      { description: 'Movistar fibra', amount: 60 },
    ];
    const r = classifyExpenses(rows);
    expect(r).toHaveLength(3);
    expect(r[0]!.category).toBe('ALIMENTACION');
    expect(r[1]!.category).toBe('COMBUSTIBLE');
    expect(r[2]!.category).toBe('SUMINISTROS');
  });
});
