import { describe, it, expect } from 'vitest';
import {
  round2,
  breakdownPayment,
  breakdownFromContractPrice,
  deriveStatus,
  getPeriodForDate,
  nextPeriodStart,
  prorationFactor,
  getMissingPeriods,
} from './paymentMath.js';

// ============================================================================
// round2
// ============================================================================
describe('round2', () => {
  it('redondea a 2 decimales hacia el más cercano', () => {
    expect(round2(1.234)).toBe(1.23);
    expect(round2(1.235)).toBe(1.24);
    expect(round2(1.236)).toBe(1.24);
  });

  it('respeta enteros y números ya con 2 decimales', () => {
    expect(round2(100)).toBe(100);
    expect(round2(0)).toBe(0);
    expect(round2(99.99)).toBe(99.99);
  });

  it('redondea negativos correctamente', () => {
    // -1.234 → -1.23 (round half to even no aplica aquí)
    expect(round2(-1.234)).toBe(-1.23);
    // -1.236 → -1.24
    expect(round2(-1.236)).toBe(-1.24);
  });

  it('mitiga errores de punto flotante (0.1 + 0.2)', () => {
    expect(round2(0.1 + 0.2)).toBe(0.3);
  });
});

// ============================================================================
// breakdownPayment — el corazón del desglose IVA
// ============================================================================
describe('breakdownPayment', () => {
  it('calcula NET a partir de GROSS con IVA 21%', () => {
    // 121€ gross → 100€ net
    expect(breakdownPayment({ amountGross: 121, vatRate: 21 })).toEqual({
      amountGross: 121,
      amountNet: 100,
    });
  });

  it('calcula GROSS a partir de NET con IVA 21%', () => {
    expect(breakdownPayment({ amountNet: 100, vatRate: 21 })).toEqual({
      amountGross: 121,
      amountNet: 100,
    });
  });

  it('respeta ambos importes si vienen los dos (el cliente sabe)', () => {
    expect(breakdownPayment({ amountGross: 121, amountNet: 99.5, vatRate: 21 })).toEqual({
      amountGross: 121,
      amountNet: 99.5,
    });
  });

  it('funciona con IVA 10% (reducido)', () => {
    expect(breakdownPayment({ amountGross: 110, vatRate: 10 })).toEqual({
      amountGross: 110,
      amountNet: 100,
    });
  });

  it('funciona con IVA 0% (exento)', () => {
    expect(breakdownPayment({ amountGross: 100, vatRate: 0 })).toEqual({
      amountGross: 100,
      amountNet: 100,
    });
  });

  it('devuelve ceros cuando no se indica ningún importe', () => {
    expect(breakdownPayment({ vatRate: 21 })).toEqual({ amountGross: 0, amountNet: 0 });
  });

  it('redondea a 2 decimales (mitigar floats)', () => {
    // 33.33€ gross / 1.21 = 27.5454... → 27.55€
    const result = breakdownPayment({ amountGross: 33.33, vatRate: 21 });
    expect(result.amountNet).toBe(27.55);
    expect(result.amountGross).toBe(33.33);
  });
});

// ============================================================================
// breakdownFromContractPrice
// ============================================================================
describe('breakdownFromContractPrice', () => {
  it('priceIncludesVat=true trata price como GROSS', () => {
    expect(breakdownFromContractPrice(121, 21, true)).toEqual({
      amountGross: 121,
      amountNet: 100,
    });
  });

  it('priceIncludesVat=false trata price como NET', () => {
    expect(breakdownFromContractPrice(100, 21, false)).toEqual({
      amountGross: 121,
      amountNet: 100,
    });
  });
});

// ============================================================================
// deriveStatus
// ============================================================================
describe('deriveStatus', () => {
  it('amountPaid 0 → PENDING aunque el due sea > 0', () => {
    expect(deriveStatus(0, 100)).toBe('PENDING');
  });

  it('amountPaid igual al due → PAID', () => {
    expect(deriveStatus(100, 100)).toBe('PAID');
  });

  it('amountPaid mayor al due → PAID (pago de más)', () => {
    expect(deriveStatus(150, 100)).toBe('PAID');
  });

  it('amountPaid > 0 pero < due → PARTIAL', () => {
    expect(deriveStatus(50, 100)).toBe('PARTIAL');
  });

  it('tolera diferencias de céntimos por redondeo flotante (0.001)', () => {
    // 99.9995 ≈ 100 → debe contar como PAID
    expect(deriveStatus(99.9995, 100)).toBe('PAID');
  });

  it('amountPaid negativo (no debería pasar, pero defensivo) → PENDING', () => {
    expect(deriveStatus(-10, 100)).toBe('PENDING');
  });
});

// ============================================================================
// getPeriodForDate
// ============================================================================
describe('getPeriodForDate', () => {
  it('MONTHLY: enero devuelve 1-31 enero', () => {
    const { periodStart, periodEnd } = getPeriodForDate(
      new Date('2026-01-15T12:00:00Z'),
      'MONTHLY',
    );
    expect(periodStart.toISOString().slice(0, 10)).toBe('2026-01-01');
    expect(periodEnd.toISOString().slice(0, 10)).toBe('2026-01-31');
  });

  it('MONTHLY: febrero año bisiesto devuelve 1-29', () => {
    // 2024 es bisiesto
    const { periodEnd } = getPeriodForDate(new Date('2024-02-15T12:00:00Z'), 'MONTHLY');
    expect(periodEnd.toISOString().slice(0, 10)).toBe('2024-02-29');
  });

  it('MONTHLY: febrero año normal devuelve 1-28', () => {
    const { periodEnd } = getPeriodForDate(new Date('2026-02-15T12:00:00Z'), 'MONTHLY');
    expect(periodEnd.toISOString().slice(0, 10)).toBe('2026-02-28');
  });

  it('QUARTERLY: febrero → Q1 (1 ene - 31 mar)', () => {
    const { periodStart, periodEnd } = getPeriodForDate(
      new Date('2026-02-15T12:00:00Z'),
      'QUARTERLY',
    );
    expect(periodStart.toISOString().slice(0, 10)).toBe('2026-01-01');
    expect(periodEnd.toISOString().slice(0, 10)).toBe('2026-03-31');
  });

  it('QUARTERLY: noviembre → Q4 (1 oct - 31 dic)', () => {
    const { periodStart, periodEnd } = getPeriodForDate(
      new Date('2026-11-15T12:00:00Z'),
      'QUARTERLY',
    );
    expect(periodStart.toISOString().slice(0, 10)).toBe('2026-10-01');
    expect(periodEnd.toISOString().slice(0, 10)).toBe('2026-12-31');
  });

  it('YEARLY: cualquier fecha → 1 ene - 31 dic del mismo año', () => {
    const { periodStart, periodEnd } = getPeriodForDate(new Date('2026-07-15T12:00:00Z'), 'YEARLY');
    expect(periodStart.toISOString().slice(0, 10)).toBe('2026-01-01');
    expect(periodEnd.toISOString().slice(0, 10)).toBe('2026-12-31');
  });
});

// ============================================================================
// nextPeriodStart
// ============================================================================
describe('nextPeriodStart', () => {
  it('MONTHLY: 1 ene → 1 feb', () => {
    const next = nextPeriodStart(new Date('2026-01-01T00:00:00Z'), 'MONTHLY');
    expect(next.toISOString().slice(0, 10)).toBe('2026-02-01');
  });

  it('MONTHLY: 1 dic → 1 ene siguiente año', () => {
    const next = nextPeriodStart(new Date('2026-12-01T00:00:00Z'), 'MONTHLY');
    expect(next.toISOString().slice(0, 10)).toBe('2027-01-01');
  });

  it('QUARTERLY: 1 ene → 1 abr', () => {
    const next = nextPeriodStart(new Date('2026-01-01T00:00:00Z'), 'QUARTERLY');
    expect(next.toISOString().slice(0, 10)).toBe('2026-04-01');
  });

  it('YEARLY: 1 ene 2026 → 1 ene 2027', () => {
    const next = nextPeriodStart(new Date('2026-01-01T00:00:00Z'), 'YEARLY');
    expect(next.toISOString().slice(0, 10)).toBe('2027-01-01');
  });
});

// ============================================================================
// prorationFactor
// ============================================================================
describe('prorationFactor', () => {
  const periodStart = new Date('2026-01-01T00:00:00Z');
  const periodEnd = new Date('2026-01-31T00:00:00Z');

  it('contrato cubre el periodo completo → factor 1', () => {
    const contractStart = new Date('2025-12-01T00:00:00Z');
    expect(prorationFactor(periodStart, periodEnd, contractStart, null)).toBe(1);
  });

  it('contrato empieza a mitad de mes → factor proporcional', () => {
    const contractStart = new Date('2026-01-16T00:00:00Z');
    // Cubre 16 ene - 31 ene = 16 días de 31 = 0.516
    expect(prorationFactor(periodStart, periodEnd, contractStart, null)).toBeCloseTo(0.516, 2);
  });

  it('contrato termina a mitad de mes → factor proporcional', () => {
    const contractStart = new Date('2025-12-01T00:00:00Z');
    const contractEnd = new Date('2026-01-15T00:00:00Z');
    // Cubre 1 ene - 15 ene = 15 días de 31 = 0.484
    expect(prorationFactor(periodStart, periodEnd, contractStart, contractEnd)).toBeCloseTo(
      0.484,
      2,
    );
  });

  it('contrato termina antes del inicio del periodo → factor 0', () => {
    const contractStart = new Date('2025-11-01T00:00:00Z');
    const contractEnd = new Date('2025-12-15T00:00:00Z');
    expect(prorationFactor(periodStart, periodEnd, contractStart, contractEnd)).toBe(0);
  });

  it('contrato empieza después del fin del periodo → factor 0', () => {
    const contractStart = new Date('2026-02-15T00:00:00Z');
    expect(prorationFactor(periodStart, periodEnd, contractStart, null)).toBe(0);
  });

  it('contrato un solo día dentro del periodo → factor pequeño pero >0', () => {
    const contractStart = new Date('2026-01-31T00:00:00Z');
    const contractEnd = new Date('2026-01-31T00:00:00Z');
    // Cubre solo el día 31 → 1/31 ≈ 0.032
    expect(prorationFactor(periodStart, periodEnd, contractStart, contractEnd)).toBeCloseTo(
      0.032,
      2,
    );
  });
});

// ============================================================================
// getMissingPeriods
// ============================================================================
describe('getMissingPeriods', () => {
  it('contrato MONTHLY de 3 meses devuelve 3 periodos', () => {
    const contractStart = new Date('2026-01-15T00:00:00Z');
    const contractEnd = new Date('2026-03-15T00:00:00Z');
    const periods = getMissingPeriods(contractStart, contractEnd, 'MONTHLY');
    expect(periods).toHaveLength(3);
    expect(periods[0]?.periodStart.toISOString().slice(0, 10)).toBe('2026-01-01');
    expect(periods[2]?.periodStart.toISOString().slice(0, 10)).toBe('2026-03-01');
  });

  it('aplica prorrateo al primer periodo si el contrato empieza a mitad', () => {
    const contractStart = new Date('2026-01-16T00:00:00Z');
    const contractEnd = new Date('2026-02-28T00:00:00Z');
    const periods = getMissingPeriods(contractStart, contractEnd, 'MONTHLY');
    expect(periods[0]?.prorationFactor).toBeLessThan(1);
    expect(periods[0]?.prorationFactor).toBeGreaterThan(0);
    expect(periods[1]?.prorationFactor).toBe(1); // febrero entero
  });

  it('respeta el horizonte `until` cuando el contrato sigue activo', () => {
    const contractStart = new Date('2026-01-01T00:00:00Z');
    const until = new Date('2026-02-15T00:00:00Z');
    const periods = getMissingPeriods(contractStart, null, 'MONTHLY', until);
    expect(periods).toHaveLength(2); // enero y febrero
  });

  it('contrato QUARTERLY de 1 año devuelve 4 trimestres', () => {
    const contractStart = new Date('2026-01-01T00:00:00Z');
    const contractEnd = new Date('2026-12-31T00:00:00Z');
    // until debe ser >= contractEnd para no truncar el horizonte
    const until = new Date('2027-01-15T00:00:00Z');
    const periods = getMissingPeriods(contractStart, contractEnd, 'QUARTERLY', until);
    expect(periods).toHaveLength(4);
  });

  it('contrato YEARLY de 2 años devuelve 2 periodos anuales', () => {
    const contractStart = new Date('2025-01-01T00:00:00Z');
    const contractEnd = new Date('2026-12-31T00:00:00Z');
    const until = new Date('2027-01-15T00:00:00Z');
    const periods = getMissingPeriods(contractStart, contractEnd, 'YEARLY', until);
    expect(periods).toHaveLength(2);
  });

  it('no devuelve periodos si contractStart está en el futuro respecto a `until`', () => {
    const contractStart = new Date('2026-06-01T00:00:00Z');
    const until = new Date('2026-01-15T00:00:00Z');
    const periods = getMissingPeriods(contractStart, null, 'MONTHLY', until);
    expect(periods).toHaveLength(0);
  });
});
