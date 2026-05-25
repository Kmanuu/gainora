import { describe, it, expect } from 'vitest';
import {
  build184Summary,
  validatePartnerShares,
  Model184ValidationError,
  type Model184Input,
} from './model184Service';

const entity = { taxId: 'E12345678', name: 'CB Demo' };

describe('validatePartnerShares', () => {
  it('acepta 100 exacto', () => {
    expect(() =>
      validatePartnerShares([
        { id: '1', taxId: 'A', fullName: 'A', sharePct: 50 },
        { id: '2', taxId: 'B', fullName: 'B', sharePct: 50 },
      ]),
    ).not.toThrow();
  });

  it('acepta 100 con tolerancia 0.01', () => {
    expect(() =>
      validatePartnerShares([
        { id: '1', taxId: 'A', fullName: 'A', sharePct: 33.33 },
        { id: '2', taxId: 'B', fullName: 'B', sharePct: 33.33 },
        { id: '3', taxId: 'C', fullName: 'C', sharePct: 33.34 },
      ]),
    ).not.toThrow();
  });

  it('rechaza suma distinta de 100', () => {
    expect(() =>
      validatePartnerShares([
        { id: '1', taxId: 'A', fullName: 'A', sharePct: 60 },
        { id: '2', taxId: 'B', fullName: 'B', sharePct: 30 },
      ]),
    ).toThrow(Model184ValidationError);
  });

  it('rechaza array vacío', () => {
    expect(() => validatePartnerShares([])).toThrow(/al menos un/);
  });

  it('rechaza % fuera de rango', () => {
    expect(() =>
      validatePartnerShares([{ id: '1', taxId: 'A', fullName: 'A', sharePct: 150 }]),
    ).toThrow(/fuera de rango/);
  });
});

describe('build184Summary', () => {
  it('CB con 2 socios al 50% reparte exactamente la mitad', () => {
    const input: Model184Input = {
      year: 2026,
      entity,
      partners: [
        { id: 'p1', taxId: 'A1234567B', fullName: 'Manuel', sharePct: 50 },
        { id: 'p2', taxId: 'B7654321A', fullName: 'Luis', sharePct: 50 },
      ],
      aggregate: {
        economicActivityNet: 40000,
        capitalMobiliarioNet: 0,
        capitalGainsNet: 0,
        withholdingsBorne: 6000,
      },
    };
    const out = build184Summary(input);
    expect(out.imputations).toHaveLength(2);
    expect(out.imputations[0]!.imputedEconomicActivity).toBe(20000);
    expect(out.imputations[1]!.imputedEconomicActivity).toBe(20000);
    expect(out.imputations[0]!.imputedWithholdings).toBe(3000);
    expect(out.totalImputed).toBe(40000);
  });

  it('SC con 3 socios al 33.33/33.33/33.34 — reparto con redondeo coherente', () => {
    const input: Model184Input = {
      year: 2026,
      entity,
      partners: [
        { id: '1', taxId: 'A', fullName: 'A', sharePct: 33.33 },
        { id: '2', taxId: 'B', fullName: 'B', sharePct: 33.33 },
        { id: '3', taxId: 'C', fullName: 'C', sharePct: 33.34 },
      ],
      aggregate: {
        economicActivityNet: 30000,
        capitalMobiliarioNet: 0,
        capitalGainsNet: 0,
        withholdingsBorne: 0,
      },
    };
    const out = build184Summary(input);
    expect(out.imputations[0]!.imputedEconomicActivity).toBe(9999);
    expect(out.imputations[1]!.imputedEconomicActivity).toBe(9999);
    expect(out.imputations[2]!.imputedEconomicActivity).toBe(10002);
    expect(out.totalImputed).toBeCloseTo(30000, 0);
  });

  it('imputa capital mobiliario y ganancias separadamente', () => {
    const input: Model184Input = {
      year: 2026,
      entity,
      partners: [{ id: '1', taxId: 'A', fullName: 'A', sharePct: 100 }],
      aggregate: {
        economicActivityNet: 10000,
        capitalMobiliarioNet: 500,
        capitalGainsNet: 200,
        withholdingsBorne: 0,
      },
    };
    const out = build184Summary(input);
    const i = out.imputations[0]!;
    expect(i.imputedEconomicActivity).toBe(10000);
    expect(i.imputedCapitalMobiliario).toBe(500);
    expect(i.imputedCapitalGains).toBe(200);
    expect(i.imputedTotal).toBe(10700);
  });

  it('total imputado = suma de aggregates', () => {
    const input: Model184Input = {
      year: 2026,
      entity,
      partners: [
        { id: '1', taxId: 'A', fullName: 'A', sharePct: 60 },
        { id: '2', taxId: 'B', fullName: 'B', sharePct: 40 },
      ],
      aggregate: {
        economicActivityNet: 5000,
        capitalMobiliarioNet: 200,
        capitalGainsNet: 100,
        withholdingsBorne: 800,
      },
    };
    const out = build184Summary(input);
    expect(out.totalImputedEconomicActivity).toBe(5000);
    expect(out.totalImputedCapitalMobiliario).toBe(200);
    expect(out.totalImputedCapitalGains).toBe(100);
    expect(out.totalImputedWithholdings).toBe(800);
  });

  it('lanza si socios no suman 100', () => {
    const input: Model184Input = {
      year: 2026,
      entity,
      partners: [{ id: '1', taxId: 'A', fullName: 'A', sharePct: 70 }],
      aggregate: {
        economicActivityNet: 1000,
        capitalMobiliarioNet: 0,
        capitalGainsNet: 0,
        withholdingsBorne: 0,
      },
    };
    expect(() => build184Summary(input)).toThrow(Model184ValidationError);
  });

  it('preserva year y entity en output', () => {
    const input: Model184Input = {
      year: 2027,
      entity: { taxId: 'X', name: 'SC Test' },
      partners: [{ id: '1', taxId: 'A', fullName: 'A', sharePct: 100 }],
      aggregate: {
        economicActivityNet: 0,
        capitalMobiliarioNet: 0,
        capitalGainsNet: 0,
        withholdingsBorne: 0,
      },
    };
    const out = build184Summary(input);
    expect(out.year).toBe(2027);
    expect(out.entity.name).toBe('SC Test');
  });

  it('losses negativos se imputan también', () => {
    const input: Model184Input = {
      year: 2026,
      entity,
      partners: [
        { id: '1', taxId: 'A', fullName: 'A', sharePct: 50 },
        { id: '2', taxId: 'B', fullName: 'B', sharePct: 50 },
      ],
      aggregate: {
        economicActivityNet: -2000, // CB en pérdidas
        capitalMobiliarioNet: 0,
        capitalGainsNet: 0,
        withholdingsBorne: 0,
      },
    };
    const out = build184Summary(input);
    expect(out.imputations[0]!.imputedEconomicActivity).toBe(-1000);
    expect(out.imputations[1]!.imputedEconomicActivity).toBe(-1000);
  });
});
