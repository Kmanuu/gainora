import { describe, it, expect } from 'vitest';
import { getFieldValue, listAllFields } from './aeatFieldMapper';
import type { Model303Summary } from './model303Types';

function summary(overrides: Partial<Model303Summary> = {}): Model303Summary {
  return {
    year: 2026,
    quarter: 1,
    bases: { rate4: 0, rate10: 0, rate21: 5000 },
    cuotas: { rate4: 0, rate10: 0, rate21: 1050 },
    surchargeBases: { rate0_5: 0, rate1_4: 0, rate5_2: 0 },
    deductible: {
      interiorBase: 2000,
      interiorQuota: 420,
      investmentBase: 0,
      investmentQuota: 0,
    },
    intracomBase: 0,
    intracomQuota: 0,
    totalDevengado: 1050,
    totalDeducible: 420,
    compensacionAnterior: 0,
    ...overrides,
  };
}

describe('getFieldValue', () => {
  it('casilla 7 (base IVA 21) devuelve la base', () => {
    const r = getFieldValue(7, summary());
    expect(r?.value).toBe(5000);
    expect(r?.label).toContain('21');
  });

  it('casilla 8 devuelve 21 como tipo', () => {
    const r = getFieldValue(8, summary());
    expect(r?.value).toBe(21);
  });

  it('casilla 8 devuelve null si NO hay base al 21', () => {
    const r = getFieldValue(8, summary({ bases: { rate4: 0, rate10: 0, rate21: 0 } }));
    expect(r?.value).toBeNull();
  });

  it('casilla 9 (cuota IVA 21) calcula la cuota', () => {
    const r = getFieldValue(9, summary());
    expect(r?.value).toBe(1050);
  });

  it('casilla 47 = total deducible', () => {
    const r = getFieldValue(47, summary());
    expect(r?.value).toBe(420);
  });

  it('casilla 46 = total devengado', () => {
    const r = getFieldValue(46, summary());
    expect(r?.value).toBe(1050);
  });

  it('casilla 64 = devengado - deducible', () => {
    const r = getFieldValue(64, summary());
    expect(r?.value).toBe(630);
  });

  it('casilla 67 = compensación anterior', () => {
    const r = getFieldValue(67, summary({ compensacionAnterior: 100 }));
    expect(r?.value).toBe(100);
  });

  it('casilla 69 = 64 - 67', () => {
    const r = getFieldValue(69, summary({ compensacionAnterior: 100 }));
    expect(r?.value).toBe(530);
  });

  it('casilla 71 (a ingresar) solo si liquidación > 0', () => {
    const r71pos = getFieldValue(71, summary());
    expect(r71pos?.value).toBe(630);
    const r71neg = getFieldValue(71, summary({ totalDevengado: 100, totalDeducible: 500 }));
    expect(r71neg?.value).toBeNull();
  });

  it('casilla 72 (a compensar) solo si liquidación < 0', () => {
    const r72neg = getFieldValue(72, summary({ totalDevengado: 100, totalDeducible: 500 }));
    expect(r72neg?.value).toBe(400);
    const r72pos = getFieldValue(72, summary());
    expect(r72pos?.value).toBeNull();
  });

  it('casilla inexistente devuelve null', () => {
    expect(getFieldValue(999, summary())).toBeNull();
  });

  it('cada casilla cita norma', () => {
    const r = getFieldValue(7, summary());
    expect(r?.reference.length).toBeGreaterThan(5);
  });

  it('casillas obligatorias marcadas', () => {
    expect(getFieldValue(7, summary())?.required).toBe(true);
    expect(getFieldValue(46, summary())?.required).toBe(true);
    expect(getFieldValue(16, summary())?.required).toBe(false);
  });
});

describe('listAllFields', () => {
  it('devuelve TODAS las casillas mapeadas', () => {
    const list = listAllFields(summary());
    expect(list.length).toBeGreaterThanOrEqual(20);
  });

  it('ordenadas por fieldNumber ascendente', () => {
    const list = listAllFields(summary());
    for (let i = 0; i < list.length - 1; i++) {
      expect(list[i]!.fieldNumber).toBeLessThan(list[i + 1]!.fieldNumber);
    }
  });

  it('agrupa por section', () => {
    const list = listAllFields(summary());
    const sections = new Set(list.map((f) => f.section));
    expect(sections.has('regimen-general')).toBe(true);
    expect(sections.has('liquidacion')).toBe(true);
    expect(sections.has('resultado')).toBe(true);
  });
});
