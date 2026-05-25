import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  build347Summary,
  isPartyReportable,
  ANNUAL_THRESHOLD_347,
  type Model347Operation,
} from './model347Service';

describe('build347Summary — casos canónicos AEAT', () => {
  it('vacío: sin terceros declarables ni below threshold', () => {
    const out = build347Summary({ year: 2026, operations: [] });
    expect(out.reportableParties).toEqual([]);
    expect(out.belowThresholdParties).toEqual([]);
    expect(out.totalReportablePartyCount).toBe(0);
  });

  it('cliente con 4.000€ (>3.005,06) aparece como reportable INCOME', () => {
    const out = build347Summary({
      year: 2026,
      operations: [
        {
          partyTaxId: 'B12345678',
          partyName: 'Cliente A',
          direction: 'INCOME',
          amountWithVat: 4000,
          quarter: 1,
        },
      ],
    });
    expect(out.reportableParties).toHaveLength(1);
    expect(out.reportableParties[0]!.annualTotal).toBe(4000);
    expect(out.totalIncomeReportable).toBe(4000);
  });

  it('cliente con 2.000€ (≤umbral) va a belowThreshold', () => {
    const out = build347Summary({
      year: 2026,
      operations: [
        {
          partyTaxId: 'B12345678',
          partyName: 'Cliente pequeño',
          direction: 'INCOME',
          amountWithVat: 2000,
          quarter: 2,
        },
      ],
    });
    expect(out.reportableParties).toHaveLength(0);
    expect(out.belowThresholdParties).toHaveLength(1);
  });

  it('cliente con EXACTAMENTE 3.005,06 NO entra (la norma exige superior)', () => {
    const out = build347Summary({
      year: 2026,
      operations: [
        {
          partyTaxId: 'X',
          partyName: 'Cliente justo',
          direction: 'INCOME',
          amountWithVat: ANNUAL_THRESHOLD_347,
          quarter: 1,
        },
      ],
    });
    expect(out.reportableParties).toHaveLength(0);
    expect(out.belowThresholdParties).toHaveLength(1);
  });

  it('cliente con 3.005,07 SÍ entra (1 céntimo por encima)', () => {
    const out = build347Summary({
      year: 2026,
      operations: [
        {
          partyTaxId: 'X',
          partyName: 'Cliente justo+',
          direction: 'INCOME',
          amountWithVat: 3005.07,
          quarter: 1,
        },
      ],
    });
    expect(out.reportableParties).toHaveLength(1);
  });

  it('mismo NIF en INCOME y EXPENSE se mantienen separados', () => {
    const out = build347Summary({
      year: 2026,
      operations: [
        {
          partyTaxId: 'A',
          partyName: 'Ambos',
          direction: 'INCOME',
          amountWithVat: 5000,
          quarter: 1,
        },
        {
          partyTaxId: 'A',
          partyName: 'Ambos',
          direction: 'EXPENSE',
          amountWithVat: 4000,
          quarter: 2,
        },
      ],
    });
    expect(out.reportableParties).toHaveLength(2);
    expect(out.totalIncomeReportable).toBe(5000);
    expect(out.totalExpenseReportable).toBe(4000);
  });

  it('desglosa correctamente por trimestre', () => {
    const out = build347Summary({
      year: 2026,
      operations: [
        {
          partyTaxId: 'A',
          partyName: 'A',
          direction: 'INCOME',
          amountWithVat: 1000,
          quarter: 1,
        },
        {
          partyTaxId: 'A',
          partyName: 'A',
          direction: 'INCOME',
          amountWithVat: 2000,
          quarter: 2,
        },
        {
          partyTaxId: 'A',
          partyName: 'A',
          direction: 'INCOME',
          amountWithVat: 500,
          quarter: 3,
        },
        {
          partyTaxId: 'A',
          partyName: 'A',
          direction: 'INCOME',
          amountWithVat: 100,
          quarter: 4,
        },
      ],
    });
    expect(out.reportableParties).toHaveLength(1);
    const rec = out.reportableParties[0]!;
    expect(rec.quarterly.Q1).toBe(1000);
    expect(rec.quarterly.Q2).toBe(2000);
    expect(rec.quarterly.Q3).toBe(500);
    expect(rec.quarterly.Q4).toBe(100);
    expect(rec.annualTotal).toBe(3600);
  });

  it('ordena reportable: INCOME antes que EXPENSE, luego por total desc', () => {
    const out = build347Summary({
      year: 2026,
      operations: [
        {
          partyTaxId: 'E1',
          partyName: 'Exp small',
          direction: 'EXPENSE',
          amountWithVat: 4000,
          quarter: 1,
        },
        {
          partyTaxId: 'I1',
          partyName: 'Inc big',
          direction: 'INCOME',
          amountWithVat: 10000,
          quarter: 1,
        },
        {
          partyTaxId: 'I2',
          partyName: 'Inc small',
          direction: 'INCOME',
          amountWithVat: 3500,
          quarter: 1,
        },
      ],
    });
    expect(out.reportableParties.map((r) => r.partyTaxId)).toEqual(['I1', 'I2', 'E1']);
  });

  it('preserva year', () => {
    expect(build347Summary({ year: 2027, operations: [] }).year).toBe(2027);
  });
});

describe('isPartyReportable', () => {
  it('false con 0', () => {
    expect(isPartyReportable(0)).toBe(false);
  });

  it('false con umbral exacto', () => {
    expect(isPartyReportable(ANNUAL_THRESHOLD_347)).toBe(false);
  });

  it('true con umbral + 0.01', () => {
    expect(isPartyReportable(ANNUAL_THRESHOLD_347 + 0.01)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Property-based con fast-check (>1000 inputs por property)
// ---------------------------------------------------------------------------

describe('build347Summary — property-based fast-check', () => {
  // Generador de operaciones con NIFs limitados (para forzar agrupación)
  const taxIdArb = fc.constantFrom('B11', 'B22', 'B33', 'B44', 'B55');
  const opArb: fc.Arbitrary<Model347Operation> = fc.record({
    partyTaxId: taxIdArb,
    partyName: fc.constant('X'),
    direction: fc.constantFrom('INCOME' as const, 'EXPENSE' as const),
    amountWithVat: fc
      .float({ min: 0, max: 50000, noNaN: true, noDefaultInfinity: true })
      .map((n) => round2(n)),
    quarter: fc.constantFrom(1, 2, 3, 4) as fc.Arbitrary<1 | 2 | 3 | 4>,
  });

  function round2(n: number): number {
    return Math.round(n * 100) / 100;
  }

  it('suma totalIncomeReportable == suma de annualTotal de INCOMEs reportables', () => {
    fc.assert(
      fc.property(fc.array(opArb, { maxLength: 50 }), (operations) => {
        const out = build347Summary({ year: 2026, operations });
        const expected = round2(
          out.reportableParties
            .filter((r) => r.direction === 'INCOME')
            .reduce((s, r) => s + r.annualTotal, 0),
        );
        expect(out.totalIncomeReportable).toBe(expected);
      }),
      { numRuns: 1000 },
    );
  });

  it('todo party tiene Q1+Q2+Q3+Q4 == annualTotal (±redondeo)', () => {
    fc.assert(
      fc.property(fc.array(opArb, { maxLength: 50 }), (operations) => {
        const out = build347Summary({ year: 2026, operations });
        for (const rec of [...out.reportableParties, ...out.belowThresholdParties]) {
          const sum = round2(
            rec.quarterly.Q1 + rec.quarterly.Q2 + rec.quarterly.Q3 + rec.quarterly.Q4,
          );
          // ±0.05 por la cadena de redondeos en agregaciones grandes
          expect(Math.abs(sum - rec.annualTotal)).toBeLessThanOrEqual(0.05);
        }
      }),
      { numRuns: 1000 },
    );
  });

  it('todo reportable supera estrictamente el umbral; todo below-threshold no lo supera', () => {
    fc.assert(
      fc.property(fc.array(opArb, { maxLength: 50 }), (operations) => {
        const out = build347Summary({ year: 2026, operations });
        for (const r of out.reportableParties) {
          expect(r.annualTotal).toBeGreaterThan(ANNUAL_THRESHOLD_347);
        }
        for (const r of out.belowThresholdParties) {
          expect(r.annualTotal).toBeLessThanOrEqual(ANNUAL_THRESHOLD_347);
        }
      }),
      { numRuns: 1000 },
    );
  });

  it('totalReportablePartyCount = reportableParties.length', () => {
    fc.assert(
      fc.property(fc.array(opArb, { maxLength: 30 }), (operations) => {
        const out = build347Summary({ year: 2026, operations });
        expect(out.totalReportablePartyCount).toBe(out.reportableParties.length);
      }),
      { numRuns: 500 },
    );
  });
});
