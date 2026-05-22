// ============================================================================
// taxSummaryService.347.test.ts — Modelo 347 anual de operaciones >3005,06€
// ============================================================================
// Elena: "todos los años, finales de febrero. Multas si no lo presentas."
// ============================================================================

import { describe, it, expect } from 'vitest';
import {
  buildModel347,
  MODEL347_THRESHOLD_EUR,
  type InvoiceForModel347,
} from './taxSummaryService.js';

function inv(overrides: Partial<InvoiceForModel347> = {}): InvoiceForModel347 {
  return {
    status: 'ISSUED',
    issueDate: new Date(Date.UTC(2026, 5, 15)), // Q2 2026
    totalGross: 1000,
    taxRegime: 'NATIONAL',
    clientTaxId: 'B12345678',
    clientName: 'Cliente Demo SL',
    clientHasSurcharge: false,
    ...overrides,
  };
}

describe('buildModel347 — umbral y filtrado', () => {
  it('incluye un cliente cuando supera 3005,06€ con UNA factura', () => {
    const out = buildModel347({
      year: 2026,
      invoices: [inv({ totalGross: 5000 })],
    });
    expect(out.totalOperations).toBe(1);
    expect(out.operations[0]?.taxId).toBe('B12345678');
    expect(out.operations[0]?.totalAmount).toBe(5000);
  });

  it('NO incluye un cliente cuando se queda en 3005,06€ exactos', () => {
    const out = buildModel347({
      year: 2026,
      invoices: [inv({ totalGross: MODEL347_THRESHOLD_EUR })],
    });
    expect(out.totalOperations).toBe(0);
  });

  it('SÍ incluye si supera por 1 céntimo', () => {
    const out = buildModel347({
      year: 2026,
      invoices: [inv({ totalGross: MODEL347_THRESHOLD_EUR + 0.01 })],
    });
    expect(out.totalOperations).toBe(1);
  });

  it('suma facturas del mismo cliente para alcanzar el umbral', () => {
    const out = buildModel347({
      year: 2026,
      invoices: [inv({ totalGross: 1500 }), inv({ totalGross: 1600 })],
    });
    expect(out.totalOperations).toBe(1);
    expect(out.operations[0]?.totalAmount).toBe(3100);
  });

  it('NO suma si están justo por debajo del umbral entre todos', () => {
    const out = buildModel347({
      year: 2026,
      invoices: [inv({ totalGross: 1000 }), inv({ totalGross: 2000 })],
    });
    expect(out.totalOperations).toBe(0);
  });
});

describe('buildModel347 — desglose por trimestre', () => {
  it('reparte los importes por trimestre según issueDate', () => {
    const out = buildModel347({
      year: 2026,
      invoices: [
        inv({ totalGross: 1500, issueDate: new Date(Date.UTC(2026, 1, 15)) }), // Q1
        inv({ totalGross: 1800, issueDate: new Date(Date.UTC(2026, 4, 15)) }), // Q2
        inv({ totalGross: 1200, issueDate: new Date(Date.UTC(2026, 8, 15)) }), // Q3
      ],
    });
    expect(out.operations[0]?.byQuarter).toEqual({
      q1: 1500,
      q2: 1800,
      q3: 1200,
      q4: 0,
    });
  });

  it('Q4 sólo se llena con facturas de oct-dic', () => {
    const out = buildModel347({
      year: 2026,
      invoices: [
        inv({ totalGross: 4000, issueDate: new Date(Date.UTC(2026, 10, 30)) }), // Q4
      ],
    });
    expect(out.operations[0]?.byQuarter.q4).toBe(4000);
  });
});

describe('buildModel347 — exclusiones por régimen y estado', () => {
  it('excluye facturas intracomunitarias (van al 349)', () => {
    const out = buildModel347({
      year: 2026,
      invoices: [inv({ totalGross: 10000, taxRegime: 'EU_INTRA' })],
    });
    expect(out.totalOperations).toBe(0);
  });

  it('excluye facturas a tercer país (van al 296)', () => {
    const out = buildModel347({
      year: 2026,
      invoices: [inv({ totalGross: 10000, taxRegime: 'NON_EU' })],
    });
    expect(out.totalOperations).toBe(0);
  });

  it('excluye facturas VOIDED', () => {
    const out = buildModel347({
      year: 2026,
      invoices: [inv({ totalGross: 4000, status: 'VOIDED' }), inv({ totalGross: 2000 })],
    });
    expect(out.totalOperations).toBe(0);
  });

  it('excluye facturas sin NIF de cliente (factura simplificada)', () => {
    const out = buildModel347({
      year: 2026,
      invoices: [inv({ totalGross: 5000, clientTaxId: null })],
    });
    expect(out.totalOperations).toBe(0);
  });

  it('excluye facturas de otros años', () => {
    const out = buildModel347({
      year: 2026,
      invoices: [inv({ totalGross: 5000, issueDate: new Date(Date.UTC(2025, 6, 1)) })],
    });
    expect(out.totalOperations).toBe(0);
  });
});

describe('buildModel347 — múltiples clientes y orden', () => {
  it('ordena las operaciones por importe descendente', () => {
    const out = buildModel347({
      year: 2026,
      invoices: [
        inv({ totalGross: 4000, clientTaxId: 'B11111111', clientName: 'Cliente A' }),
        inv({ totalGross: 8000, clientTaxId: 'B22222222', clientName: 'Cliente B' }),
        inv({ totalGross: 5000, clientTaxId: 'B33333333', clientName: 'Cliente C' }),
      ],
    });
    expect(out.operations.map((op) => op.taxId)).toEqual(['B22222222', 'B33333333', 'B11111111']);
  });

  it('marca hasSurcharge si el cliente tiene recargo de equivalencia', () => {
    const out = buildModel347({
      year: 2026,
      invoices: [inv({ totalGross: 4000, clientHasSurcharge: true })],
    });
    expect(out.operations[0]?.hasSurcharge).toBe(true);
  });

  it('si una factura del mismo cliente lleva recargo, el cliente queda marcado', () => {
    const out = buildModel347({
      year: 2026,
      invoices: [
        inv({ totalGross: 2000, clientHasSurcharge: false }),
        inv({ totalGross: 2000, clientHasSurcharge: true }),
      ],
    });
    expect(out.operations[0]?.hasSurcharge).toBe(true);
  });

  it('totalAmount suma sólo los clientes que entran al modelo', () => {
    const out = buildModel347({
      year: 2026,
      invoices: [
        inv({ totalGross: 4000, clientTaxId: 'B11111111' }),
        inv({ totalGross: 2000, clientTaxId: 'B22222222' }), // no entra
      ],
    });
    expect(out.totalAmount).toBe(4000);
    expect(out.totalOperations).toBe(1);
  });
});
