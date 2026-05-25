import { describe, it, expect } from 'vitest';
import {
  compareTaxFiling,
  buildNoMismatchMessage,
  type TaxFiling,
  type CompareInput,
} from './asesorMismatch';

const baseG: TaxFiling = {
  modelCode: '303',
  year: 2026,
  quarter: 1,
  amountToPay: 1200,
};
const baseA: TaxFiling = {
  modelCode: '303',
  year: 2026,
  quarter: 1,
  amountToPay: 1200,
};

describe('compareTaxFiling — casos canónicos', () => {
  it('valores iguales → sin discrepancias', () => {
    const result = compareTaxFiling({ gainoraCalc: baseG, asesorFiling: baseA });
    expect(result).toEqual([]);
  });

  it('diferencia menor a tolerancia (5€) → ignorada', () => {
    const result = compareTaxFiling({
      gainoraCalc: baseG,
      asesorFiling: { ...baseA, amountToPay: 1203 },
    });
    expect(result).toEqual([]);
  });

  it('diferencia mayor en € pero menor en % → ignorada si % < tolerancePct', () => {
    const result = compareTaxFiling({
      gainoraCalc: { ...baseG, amountToPay: 100000 },
      asesorFiling: { ...baseA, amountToPay: 100500 },
    });
    // 500€ es mucho pero <1% de 100k → ignorada
    expect(result).toEqual([]);
  });

  it('diferencia notable → discrepancia warning', () => {
    const result = compareTaxFiling({
      gainoraCalc: baseG,
      asesorFiling: { ...baseA, amountToPay: 1350 },
    });
    expect(result).toHaveLength(1);
    expect(result[0]!.severity).toBe('warning');
    expect(result[0]!.ruleId).toBe('mismatch-total');
    expect(result[0]!.diff).toBeCloseTo(150, 2);
  });

  it('diferencia enorme → discrepancia critical', () => {
    const result = compareTaxFiling({
      gainoraCalc: baseG,
      asesorFiling: { ...baseA, amountToPay: 700 },
    });
    expect(result[0]!.severity).toBe('critical');
    expect(result[0]!.diff).toBeCloseTo(500, 2);
  });

  it('mensaje del body NO acusa al asesor', () => {
    const result = compareTaxFiling({
      gainoraCalc: baseG,
      asesorFiling: { ...baseA, amountToPay: 1350 },
    });
    expect(result[0]!.body.toLowerCase()).not.toContain('error');
    expect(result[0]!.body.toLowerCase()).not.toContain('mal');
    expect(result[0]!.suggestedAction.toLowerCase()).toContain('coméntalo');
  });

  it('compara campo por campo si hay desglose', () => {
    const g: TaxFiling = {
      ...baseG,
      fields: { '01': 800, '03': 168, '67': 100 },
    };
    const a: TaxFiling = {
      ...baseA,
      fields: { '01': 750, '03': 168, '67': 100 },
    };
    const result = compareTaxFiling({ gainoraCalc: g, asesorFiling: a });
    expect(result.some((d) => d.ruleId === 'mismatch-field-01')).toBe(true);
    expect(result.some((d) => d.ruleId === 'mismatch-field-03')).toBe(false);
  });

  it('lanza si modelos distintos', () => {
    expect(() =>
      compareTaxFiling({
        gainoraCalc: { ...baseG, modelCode: '303' },
        asesorFiling: { ...baseA, modelCode: '130' },
      }),
    ).toThrow(/modelos distintos/);
  });

  it('lanza si años distintos', () => {
    expect(() =>
      compareTaxFiling({
        gainoraCalc: { ...baseG, year: 2025 },
        asesorFiling: { ...baseA, year: 2026 },
      }),
    ).toThrow(/Años distintos/);
  });

  it('lanza si quarters distintos', () => {
    expect(() =>
      compareTaxFiling({
        gainoraCalc: { ...baseG, quarter: 1 },
        asesorFiling: { ...baseA, quarter: 2 },
      }),
    ).toThrow(/Trimestres distintos/);
  });

  it('ordena por severidad: critical → warning → info', () => {
    const g: TaxFiling = {
      ...baseG,
      fields: { '01': 1000, '03': 100, '67': 1000 },
    };
    const a: TaxFiling = {
      ...baseA,
      fields: { '01': 850, '03': 120, '67': 200 }, // critical, warning, critical
    };
    const result = compareTaxFiling({ gainoraCalc: g, asesorFiling: a });
    expect(result[0]!.severity).toBe('critical');
    const severities = result.map((d) => d.severity);
    expect(severities.indexOf('warning')).toBeGreaterThanOrEqual(
      severities.lastIndexOf('critical'),
    );
  });

  it('tolerancia personalizable', () => {
    const result = compareTaxFiling({
      gainoraCalc: baseG,
      asesorFiling: { ...baseA, amountToPay: 1280 },
      toleranceEur: 100,
    });
    // 80€ < tolerancia 100 → ignorada
    expect(result).toEqual([]);
  });

  it('campo en asesor pero no en gainora se compara contra 0', () => {
    const g: TaxFiling = { ...baseG, fields: {} };
    const a: TaxFiling = { ...baseA, fields: { '99': 500 } };
    const result = compareTaxFiling({ gainoraCalc: g, asesorFiling: a });
    expect(result.some((d) => d.fieldName === '99')).toBe(true);
  });

  it('modelo 390 anual (quarter null) válido', () => {
    const g: TaxFiling = {
      modelCode: '390',
      year: 2026,
      quarter: null,
      amountToPay: 5500,
    };
    const a: TaxFiling = { ...g, amountToPay: 5500 };
    expect(compareTaxFiling({ gainoraCalc: g, asesorFiling: a })).toEqual([]);
  });
});

describe('buildNoMismatchMessage', () => {
  it('mensaje incluye modelo y periodo', () => {
    const msg = buildNoMismatchMessage({
      gainoraCalc: baseG,
      asesorFiling: baseA,
    });
    expect(msg).toContain('303');
    expect(msg).toContain('Q1 2026');
    expect(msg.toLowerCase()).toContain('cuadra');
  });

  it('mensaje en modelo anual omite quarter', () => {
    const g: TaxFiling = {
      modelCode: '390',
      year: 2026,
      quarter: null,
      amountToPay: 0,
    };
    const msg = buildNoMismatchMessage({ gainoraCalc: g, asesorFiling: g });
    expect(msg).toContain('390');
    expect(msg).not.toContain('Q');
  });
});
