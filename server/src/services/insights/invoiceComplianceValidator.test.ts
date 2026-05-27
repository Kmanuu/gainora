import { describe, it, expect } from 'vitest';
import {
  validateInvoice,
  checkInvoiceNumber,
  checkIssueDate,
  checkIssuerNif,
  checkCustomerNif,
  checkLineItems,
  checkVatRate,
  checkBaseSum,
  checkTotalArithmetic,
  checkRectificativaRef,
  checkExemptHasReason,
  checkIntracomVatId,
  checkIrpfRange,
  type InvoiceInput,
} from './invoiceComplianceValidator.js';

const VALID: InvoiceInput = {
  invoiceNumber: '2026/001',
  issueDate: '2026-03-15',
  issuerNif: '00000000T', // 0 mod 23 = 0 → T (válido)
  issuerName: 'Manuel Laguna',
  issuerAddress: 'Calle Mayor 1, Madrid',
  customerNif: 'B12345678',
  customerName: 'Acme S.L.',
  lineItems: [{ description: 'Consultoría', quantity: 10, unitPrice: 100, vatRate: 21 }],
  reportedBase: 1000,
  reportedVat: 210,
  reportedTotal: 1210,
  operationType: 'NATIONAL',
};

describe('checkInvoiceNumber (I001)', () => {
  it('vacío → error', () => {
    expect(checkInvoiceNumber({ ...VALID, invoiceNumber: '' })).toHaveLength(1);
  });
  it('válido → ok', () => {
    expect(checkInvoiceNumber(VALID)).toEqual([]);
  });
});

describe('checkIssueDate (I002)', () => {
  it('fecha futura → error', () => {
    expect(checkIssueDate({ ...VALID, issueDate: '2030-01-01' }, '2026-05-25')).toHaveLength(1);
  });
  it('formato inválido → error', () => {
    expect(checkIssueDate({ ...VALID, issueDate: '15-03-2026' }, '2026-05-25')).toHaveLength(1);
  });
  it('vacío → error', () => {
    expect(checkIssueDate({ ...VALID, issueDate: '' }, '2026-05-25')).toHaveLength(1);
  });
  it('válida → ok', () => {
    expect(checkIssueDate(VALID, '2026-05-25')).toEqual([]);
  });
});

describe('checkIssuerNif (I003)', () => {
  it('inválido (mala letra) → error', () => {
    // 12345678 mod 23 = 14 → 'Z'. Forzamos 'A' que es índice 4 — debe fallar.
    expect(checkIssuerNif({ ...VALID, issuerNif: '12345678A' })).toHaveLength(1);
  });
  it('NIE válido', () => {
    // X0000000T → prefix 0 → 0%23=0 → T
    expect(checkIssuerNif({ ...VALID, issuerNif: 'X0000000T' })).toEqual([]);
  });
  it('CIF formato válido (sin checksum)', () => {
    expect(checkIssuerNif({ ...VALID, issuerNif: 'B12345678' })).toEqual([]);
  });
});

describe('checkCustomerNif (I006)', () => {
  it('NATIONAL B2B sin NIF → error', () => {
    expect(checkCustomerNif({ ...VALID, customerNif: '' })).toHaveLength(1);
  });
  it('export sin NIF → ok', () => {
    expect(
      checkCustomerNif({ ...VALID, customerNif: '', operationType: 'EXPORT', reportedTotal: 100 }),
    ).toEqual([]);
  });
});

describe('checkLineItems (I008)', () => {
  it('lista vacía → error', () => {
    expect(checkLineItems({ ...VALID, lineItems: [] })).toHaveLength(1);
  });
  it('quantity 0 → error', () => {
    const issues = checkLineItems({
      ...VALID,
      lineItems: [{ description: 'x', quantity: 0, unitPrice: 10, vatRate: 21 }],
    });
    expect(issues.length).toBeGreaterThanOrEqual(1);
  });
  it('precio negativo → error', () => {
    const issues = checkLineItems({
      ...VALID,
      lineItems: [{ description: 'x', quantity: 1, unitPrice: -5, vatRate: 21 }],
    });
    expect(issues.length).toBeGreaterThanOrEqual(1);
  });
  it('descripción vacía → error', () => {
    const issues = checkLineItems({
      ...VALID,
      lineItems: [{ description: '', quantity: 1, unitPrice: 10, vatRate: 21 }],
    });
    expect(issues.length).toBeGreaterThanOrEqual(1);
  });
});

describe('checkVatRate (I009)', () => {
  it('tipo 16% inválido', () => {
    expect(
      checkVatRate({
        ...VALID,
        lineItems: [{ description: 'x', quantity: 1, unitPrice: 100, vatRate: 16 }],
      }),
    ).toHaveLength(1);
  });
  it('0/4/10/21 válidos', () => {
    for (const r of [0, 4, 10, 21]) {
      expect(
        checkVatRate({
          ...VALID,
          lineItems: [{ description: 'x', quantity: 1, unitPrice: 100, vatRate: r }],
        }),
      ).toEqual([]);
    }
  });
});

describe('checkBaseSum (I010)', () => {
  it('base ≠ suma de líneas → error', () => {
    expect(checkBaseSum({ ...VALID, reportedBase: 999 })).toHaveLength(1);
  });
  it('aplica descuentos', () => {
    const inv: InvoiceInput = {
      ...VALID,
      lineItems: [
        { description: 'x', quantity: 10, unitPrice: 100, discountPercent: 10, vatRate: 21 },
      ],
      reportedBase: 900,
      reportedVat: 189,
      reportedTotal: 1089,
    };
    expect(checkBaseSum(inv)).toEqual([]);
  });
});

describe('checkTotalArithmetic (I011)', () => {
  it('total ≠ base + IVA → error', () => {
    expect(checkTotalArithmetic({ ...VALID, reportedTotal: 1500 })).toHaveLength(1);
  });
  it('aplica IRPF', () => {
    const inv = { ...VALID, reportedIrpfPercent: 15, reportedTotal: 1210 - 150 };
    expect(checkTotalArithmetic(inv)).toEqual([]);
  });
});

describe('checkRectificativaRef (I012)', () => {
  it('R-001 sin referencia → error', () => {
    expect(checkRectificativaRef({ ...VALID, invoiceNumber: 'R-2026/001' })).toHaveLength(1);
  });
  it('RECT-001 con referencia → ok', () => {
    expect(
      checkRectificativaRef({
        ...VALID,
        invoiceNumber: 'RECT-2026/001',
        rectifiesInvoiceNumber: '2026/001',
      }),
    ).toEqual([]);
  });
  it('factura normal no detecta', () => {
    expect(checkRectificativaRef(VALID)).toEqual([]);
  });
});

describe('checkExemptHasReason (I013)', () => {
  it('tipo 0 sin motivo → error', () => {
    expect(
      checkExemptHasReason({
        ...VALID,
        lineItems: [{ description: 'x', quantity: 1, unitPrice: 100, vatRate: 0 }],
      }),
    ).toHaveLength(1);
  });
  it('tipo 0 con motivo → ok', () => {
    expect(
      checkExemptHasReason({
        ...VALID,
        lineItems: [{ description: 'x', quantity: 1, unitPrice: 100, vatRate: 0 }],
        vatExemptReason: 'Operación intracomunitaria art. 25 LIVA',
      }),
    ).toEqual([]);
  });
});

describe('checkIntracomVatId (I014)', () => {
  it('intracom sin VAT ID válido → error', () => {
    expect(
      checkIntracomVatId({
        ...VALID,
        operationType: 'INTRACOM',
        customerNif: '12345',
      }),
    ).toHaveLength(1);
  });
  it('intracom con VAT ID FR válido → ok', () => {
    expect(
      checkIntracomVatId({
        ...VALID,
        operationType: 'INTRACOM',
        customerNif: 'FR12345678901',
      }),
    ).toEqual([]);
  });
  it('NATIONAL ignora la regla', () => {
    expect(checkIntracomVatId(VALID)).toEqual([]);
  });
});

describe('checkIrpfRange (I015)', () => {
  it('IRPF 50% → error', () => {
    expect(checkIrpfRange({ ...VALID, reportedIrpfPercent: 50 })).toHaveLength(1);
  });
  it('IRPF negativo → error', () => {
    expect(checkIrpfRange({ ...VALID, reportedIrpfPercent: -5 })).toHaveLength(1);
  });
  it('IRPF 15% válido', () => {
    expect(checkIrpfRange({ ...VALID, reportedIrpfPercent: 15 })).toEqual([]);
  });
});

describe('validateInvoice (orquestador)', () => {
  it('factura perfecta → score 100, ok=true', () => {
    const r = validateInvoice(VALID, { today: '2026-05-25' });
    expect(r.ok).toBe(true);
    expect(r.errorCount).toBe(0);
    expect(r.score).toBe(100);
  });

  it('múltiples errores reducen score', () => {
    const r = validateInvoice(
      {
        ...VALID,
        invoiceNumber: '',
        issuerName: '',
        reportedTotal: 9999,
      },
      { today: '2026-05-25' },
    );
    expect(r.ok).toBe(false);
    expect(r.errorCount).toBeGreaterThanOrEqual(3);
    expect(r.score).toBeLessThanOrEqual(70);
  });

  it('score nunca <0', () => {
    const r = validateInvoice(
      {
        ...VALID,
        invoiceNumber: '',
        issueDate: '',
        issuerNif: '',
        issuerName: '',
        issuerAddress: '',
        customerNif: '',
        customerName: '',
        lineItems: [],
        reportedBase: 0,
        reportedVat: 0,
        reportedTotal: 999,
      },
      { today: '2026-05-25' },
    );
    expect(r.score).toBeGreaterThanOrEqual(0);
  });

  it('issues llevan field para UI navegación', () => {
    const r = validateInvoice({ ...VALID, invoiceNumber: '' }, { today: '2026-05-25' });
    expect(r.issues[0]!.field).toBe('invoiceNumber');
  });
});
