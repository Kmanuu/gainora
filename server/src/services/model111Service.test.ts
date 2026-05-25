import { describe, it, expect } from 'vitest';
import {
  build111Summary,
  shouldPresent111,
  PROFESSIONAL_WITHHOLDING_RATE,
  PROFESSIONAL_NEW_WITHHOLDING_RATE,
  AWARD_WITHHOLDING_RATE,
} from './model111Service';

describe('build111Summary — casos AEAT canónicos', () => {
  it('Q vacío: todas las categorías en cero, totalToPay = 0', () => {
    const out = build111Summary({ year: 2026, quarter: 1, items: [] });
    expect(out.employees.recipientCount).toBe(0);
    expect(out.professionals.baseTotal).toBe(0);
    expect(out.totalToPay).toBe(0);
    expect(shouldPresent111(out)).toBe(false);
  });

  it('1 profesional al 15% (caso típico — abogado del autónomo)', () => {
    const out = build111Summary({
      year: 2026,
      quarter: 1,
      items: [
        {
          kind: 'PROFESSIONAL',
          payeeId: 'abogado-1',
          base: 1000,
          withholding: 1000 * PROFESSIONAL_WITHHOLDING_RATE,
        },
      ],
    });
    expect(out.professionals.recipientCount).toBe(1);
    expect(out.professionals.baseTotal).toBe(1000);
    expect(out.professionals.withholdingTotal).toBe(150);
    expect(out.totalToPay).toBe(150);
    expect(shouldPresent111(out)).toBe(true);
  });

  it('Profesional joven al 7% (Art. 95.1 RIRPF)', () => {
    const out = build111Summary({
      year: 2026,
      quarter: 2,
      items: [
        {
          kind: 'PROFESSIONAL',
          payeeId: 'consultor-nuevo',
          base: 2000,
          withholding: 2000 * PROFESSIONAL_NEW_WITHHOLDING_RATE,
        },
      ],
    });
    expect(out.professionals.withholdingTotal).toBe(140);
    expect(out.totalToPay).toBe(140);
  });

  it('Empleado en nómina + profesional + curso — categorías separadas', () => {
    const out = build111Summary({
      year: 2026,
      quarter: 3,
      items: [
        { kind: 'EMPLOYEE', payeeId: 'emp1', base: 1500, withholding: 180 }, // 12% según tablas
        {
          kind: 'PROFESSIONAL',
          payeeId: 'gestoria',
          base: 600,
          withholding: 90,
        }, // 15%
        { kind: 'COURSE', payeeId: 'profesor-x', base: 400, withholding: 60 }, // 15%
      ],
    });

    expect(out.employees.recipientCount).toBe(1);
    expect(out.employees.baseTotal).toBe(1500);
    expect(out.employees.withholdingTotal).toBe(180);

    expect(out.professionals.recipientCount).toBe(1);
    expect(out.professionals.withholdingTotal).toBe(90);

    expect(out.courses.recipientCount).toBe(1);
    expect(out.courses.withholdingTotal).toBe(60);

    expect(out.totalToPay).toBe(330);
  });

  it('Cuenta perceptores únicos cuando un mismo profesional emite 2 facturas', () => {
    const out = build111Summary({
      year: 2026,
      quarter: 4,
      items: [
        {
          kind: 'PROFESSIONAL',
          payeeId: 'abogado-1',
          base: 500,
          withholding: 75,
        },
        {
          kind: 'PROFESSIONAL',
          payeeId: 'abogado-1',
          base: 800,
          withholding: 120,
        },
        {
          kind: 'PROFESSIONAL',
          payeeId: 'abogado-2',
          base: 1000,
          withholding: 150,
        },
      ],
    });
    expect(out.professionals.recipientCount).toBe(2);
    expect(out.professionals.baseTotal).toBe(2300);
    expect(out.professionals.withholdingTotal).toBe(345);
  });

  it('Premio al 19% (Art. 75.2.c RIRPF)', () => {
    const out = build111Summary({
      year: 2026,
      quarter: 2,
      items: [
        {
          kind: 'AWARD',
          payeeId: 'ganador',
          base: 5000,
          withholding: 5000 * AWARD_WITHHOLDING_RATE,
        },
      ],
    });
    expect(out.awards.withholdingTotal).toBe(950);
    expect(out.totalToPay).toBe(950);
  });

  it('Atrasos de empleado se imputan a la categoría separada', () => {
    const out = build111Summary({
      year: 2026,
      quarter: 1,
      items: [
        { kind: 'EMPLOYEE', payeeId: 'emp1', base: 2000, withholding: 240 },
        {
          kind: 'EMPLOYEE_BACK_PAY',
          payeeId: 'emp1',
          base: 500,
          withholding: 60,
        },
      ],
    });
    expect(out.employees.baseTotal).toBe(2000);
    expect(out.employeesBackPay.baseTotal).toBe(500);
    expect(out.totalToPay).toBe(300);
  });

  it('Aprovechamiento forestal al 19% (caso minoritario pero existente)', () => {
    const out = build111Summary({
      year: 2026,
      quarter: 3,
      items: [{ kind: 'FORESTRY', payeeId: 'maderera-1', base: 10000, withholding: 1900 }],
    });
    expect(out.forestry.withholdingTotal).toBe(1900);
    expect(out.totalToPay).toBe(1900);
  });

  it('Redondeo a 2 decimales en sumas con muchos items', () => {
    const items = Array.from({ length: 100 }, (_, i) => ({
      kind: 'PROFESSIONAL' as const,
      payeeId: `prof-${i}`,
      base: 33.33,
      withholding: 5.0, // 15% de 33.33 = 4.9995 → 5.00 redondeado
    }));
    const out = build111Summary({ year: 2026, quarter: 1, items });
    expect(out.professionals.recipientCount).toBe(100);
    expect(out.professionals.baseTotal).toBe(3333);
    expect(out.professionals.withholdingTotal).toBe(500);
  });

  it('totalToPay = suma de TODAS las categorías', () => {
    const out = build111Summary({
      year: 2026,
      quarter: 4,
      items: [
        { kind: 'EMPLOYEE', payeeId: 'e1', base: 100, withholding: 12 },
        { kind: 'PROFESSIONAL', payeeId: 'p1', base: 100, withholding: 15 },
        { kind: 'COURSE', payeeId: 'c1', base: 100, withholding: 15 },
        { kind: 'AWARD', payeeId: 'a1', base: 100, withholding: 19 },
        { kind: 'FORESTRY', payeeId: 'f1', base: 100, withholding: 19 },
      ],
    });
    expect(out.totalToPay).toBe(12 + 15 + 15 + 19 + 19);
  });

  it('Preserva year y quarter del input', () => {
    const out = build111Summary({ year: 2026, quarter: 2, items: [] });
    expect(out.year).toBe(2026);
    expect(out.quarter).toBe(2);
  });

  it('shouldPresent111 false con totalToPay = 0', () => {
    const out = build111Summary({
      year: 2026,
      quarter: 1,
      items: [{ kind: 'PROFESSIONAL', payeeId: 'x', base: 0, withholding: 0 }],
    });
    expect(shouldPresent111(out)).toBe(false);
  });

  it('shouldPresent111 true en cuanto hay 1 céntimo retenido', () => {
    const out = build111Summary({
      year: 2026,
      quarter: 1,
      items: [{ kind: 'PROFESSIONAL', payeeId: 'x', base: 1, withholding: 0.01 }],
    });
    expect(shouldPresent111(out)).toBe(true);
  });
});
