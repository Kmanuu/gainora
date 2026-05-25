import { describe, it, expect } from 'vitest';
import {
  build115Summary,
  shouldPresent115,
  landlordsAboveAnnualThreshold,
  RENTAL_WITHHOLDING_RATE,
  ANNUAL_EXEMPTION_THRESHOLD,
} from './model115Service';

describe('build115Summary', () => {
  it('vacío: todo a 0', () => {
    const out = build115Summary({ year: 2026, quarter: 1, items: [] });
    expect(out.cash.landlordCount).toBe(0);
    expect(out.totalToPay).toBe(0);
    expect(shouldPresent115(out)).toBe(false);
  });

  it('1 arrendador local oficina — alquiler 1000€/mes, retención 190€ (19%)', () => {
    const out = build115Summary({
      year: 2026,
      quarter: 1,
      items: [
        // 3 meses de alquiler
        {
          landlordId: 'arr-1',
          base: 1000,
          withholding: 1000 * RENTAL_WITHHOLDING_RATE,
        },
        {
          landlordId: 'arr-1',
          base: 1000,
          withholding: 1000 * RENTAL_WITHHOLDING_RATE,
        },
        {
          landlordId: 'arr-1',
          base: 1000,
          withholding: 1000 * RENTAL_WITHHOLDING_RATE,
        },
      ],
    });
    expect(out.cash.landlordCount).toBe(1);
    expect(out.cash.baseTotal).toBe(3000);
    expect(out.cash.withholdingTotal).toBe(570);
    expect(out.totalToPay).toBe(570);
  });

  it('Múltiples arrendadores se cuentan unique', () => {
    const out = build115Summary({
      year: 2026,
      quarter: 2,
      items: [
        { landlordId: 'arr-A', base: 500, withholding: 95 },
        { landlordId: 'arr-A', base: 500, withholding: 95 },
        { landlordId: 'arr-B', base: 800, withholding: 152 },
      ],
    });
    expect(out.cash.landlordCount).toBe(2);
    expect(out.cash.baseTotal).toBe(1800);
    expect(out.cash.withholdingTotal).toBe(342);
  });

  it('Separa renta dinero vs renta en especie', () => {
    const out = build115Summary({
      year: 2026,
      quarter: 3,
      items: [
        { landlordId: 'arr-1', base: 1000, withholding: 190 },
        { landlordId: 'arr-2', base: 500, withholding: 95, inKind: true },
      ],
    });
    expect(out.cash.landlordCount).toBe(1);
    expect(out.cash.baseTotal).toBe(1000);
    expect(out.inKind.landlordCount).toBe(1);
    expect(out.inKind.baseTotal).toBe(500);
    expect(out.totalToPay).toBe(285);
  });

  it('Preserva year y quarter', () => {
    const out = build115Summary({ year: 2027, quarter: 4, items: [] });
    expect(out.year).toBe(2027);
    expect(out.quarter).toBe(4);
  });

  it('shouldPresent115 false con totalToPay = 0', () => {
    expect(
      shouldPresent115({
        year: 2026,
        quarter: 1,
        cash: { landlordCount: 0, baseTotal: 0, withholdingTotal: 0 },
        inKind: { landlordCount: 0, baseTotal: 0, withholdingTotal: 0 },
        totalToPay: 0,
      }),
    ).toBe(false);
  });

  it('Redondeo correcto con muchas filas', () => {
    const items = Array.from({ length: 12 }, () => ({
      landlordId: 'arr-1',
      base: 833.33,
      withholding: 158.33, // 19% de 833.33 = 158.3327 → 158.33
    }));
    const out = build115Summary({ year: 2026, quarter: 1, items });
    expect(out.cash.baseTotal).toBe(9999.96);
    expect(out.cash.withholdingTotal).toBe(1899.96);
  });
});

describe('landlordsAboveAnnualThreshold', () => {
  it('filtra arrendadores con renta anual ≥ 900€', () => {
    const annual = new Map([
      ['arr-A', 1200],
      ['arr-B', 500],
      ['arr-C', ANNUAL_EXEMPTION_THRESHOLD],
      ['arr-D', 899.99],
    ]);
    const filtered = landlordsAboveAnnualThreshold(annual);
    expect(filtered).toContain('arr-A');
    expect(filtered).toContain('arr-C');
    expect(filtered).not.toContain('arr-B');
    expect(filtered).not.toContain('arr-D');
  });

  it('mapa vacío devuelve array vacío', () => {
    expect(landlordsAboveAnnualThreshold(new Map())).toEqual([]);
  });

  it('umbral exactamente 900 califica (≥)', () => {
    const annual = new Map([['arr-X', 900]]);
    expect(landlordsAboveAnnualThreshold(annual)).toEqual(['arr-X']);
  });
});
