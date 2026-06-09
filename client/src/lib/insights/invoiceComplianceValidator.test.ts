import { describe, it, expect } from 'vitest';
import {
  validateInvoice,
  checkInvoiceNumber,
  checkIssueDate,
  checkIssuerNif,
  checkIssuerName,
  checkIssuerAddress,
  checkCustomerNif,
  checkCustomerName,
  checkLineItems,
  checkVatRate,
  checkBaseSum,
  checkTotalArithmetic,
  checkRectificativaRef,
  checkExemptHasReason,
  checkIntracomVatId,
  checkIrpfRange,
  type InvoiceInput,
} from './invoiceComplianceValidator';

// NIF/CIF válidos verificados con módulo 23:
// 12345678Z: 12345678 % 23 = 14 → letra Z ✓
// X1234567L: prefijo '0' → 01234567 % 23 = 19 → letra L ✓
// B12345678: CIF formato /^[ABCDEFGHJKLMNPQRSUVW]\d{7}[AJ0-9]$/ ✓
const TODAY = '2026-06-09';

const BASE_LINE: InvoiceInput['lineItems'][0] = {
  description: 'Servicios de consultoría',
  quantity: 1,
  unitPrice: 1000,
  vatRate: 21,
};

const VALID: InvoiceInput = {
  invoiceNumber: 'F2026-001',
  issueDate: '2026-06-01',
  issuerNif: '12345678Z',
  issuerName: 'Manuel Laguna Autónomo',
  issuerAddress: 'Calle Mayor 1, 28001 Madrid',
  customerNif: 'B12345678',
  customerName: 'Cliente S.L.',
  lineItems: [BASE_LINE],
  reportedBase: 1000,
  reportedVat: 210,
  reportedTotal: 1210,
};

describe('invoiceComplianceValidator', () => {
  // -------------------------------------------------------------------------
  // Caso feliz: factura completa y correcta
  // -------------------------------------------------------------------------

  it('factura válida completa → ok=true, score=100, 0 issues', () => {
    const result = validateInvoice(VALID, { today: TODAY });
    expect(result.ok).toBe(true);
    expect(result.errorCount).toBe(0);
    expect(result.warningCount).toBe(0);
    expect(result.score).toBe(100);
    expect(result.issues).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // I001 — Número de factura
  // -------------------------------------------------------------------------

  it('I001: número de factura vacío → error', () => {
    const issues = checkInvoiceNumber({ ...VALID, invoiceNumber: '' });
    expect(issues).toHaveLength(1);
    expect(issues[0].code).toBe('I001');
    expect(issues[0].severity).toBe('error');
    expect(issues[0].field).toBe('invoiceNumber');
  });

  it('I001: número de factura solo espacios → error', () => {
    const issues = checkInvoiceNumber({ ...VALID, invoiceNumber: '   ' });
    expect(issues).toHaveLength(1);
    expect(issues[0].code).toBe('I001');
  });

  it('I001: número de factura presente → sin issues', () => {
    expect(checkInvoiceNumber({ ...VALID, invoiceNumber: 'F-001' })).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // I002 — Fecha de emisión
  // -------------------------------------------------------------------------

  it('I002: fecha de emisión ausente → error', () => {
    const issues = checkIssueDate({ ...VALID, issueDate: '' }, TODAY);
    expect(issues).toHaveLength(1);
    expect(issues[0].code).toBe('I002');
  });

  it('I002: fecha con formato inválido → error', () => {
    const issues = checkIssueDate({ ...VALID, issueDate: '01/06/2026' }, TODAY);
    expect(issues[0].code).toBe('I002');
  });

  it('I002: fecha futura → error', () => {
    const issues = checkIssueDate({ ...VALID, issueDate: '2026-12-31' }, TODAY);
    expect(issues[0].code).toBe('I002');
    expect(issues[0].message).toContain('futura');
  });

  it('I002: fecha hoy → sin issues', () => {
    expect(checkIssueDate({ ...VALID, issueDate: TODAY }, TODAY)).toHaveLength(0);
  });

  it('I002: fecha pasada → sin issues', () => {
    expect(checkIssueDate({ ...VALID, issueDate: '2026-01-15' }, TODAY)).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // I003 — NIF emisor
  // -------------------------------------------------------------------------

  it('I003: NIF emisor inválido → error', () => {
    const issues = checkIssuerNif({ ...VALID, issuerNif: '12345678A' }); // letra incorrecta
    expect(issues[0].code).toBe('I003');
  });

  it('I003: NIF emisor vacío → error', () => {
    const issues = checkIssuerNif({ ...VALID, issuerNif: '' });
    expect(issues[0].code).toBe('I003');
  });

  it('I003: DNI válido (12345678Z) → sin issues', () => {
    expect(checkIssuerNif({ ...VALID, issuerNif: '12345678Z' })).toHaveLength(0);
  });

  it('I003: NIE válido (X1234567L) → sin issues', () => {
    expect(checkIssuerNif({ ...VALID, issuerNif: 'X1234567L' })).toHaveLength(0);
  });

  it('I003: CIF válido (B12345678) → sin issues', () => {
    expect(checkIssuerNif({ ...VALID, issuerNif: 'B12345678' })).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // I004 — Nombre emisor
  // -------------------------------------------------------------------------

  it('I004: nombre emisor vacío → error', () => {
    const issues = checkIssuerName({ ...VALID, issuerName: '' });
    expect(issues[0].code).toBe('I004');
  });

  it('I004: nombre emisor presente → sin issues', () => {
    expect(checkIssuerName({ ...VALID, issuerName: 'Acme S.L.' })).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // I005 — Domicilio emisor
  // -------------------------------------------------------------------------

  it('I005: domicilio emisor vacío → error', () => {
    const issues = checkIssuerAddress({ ...VALID, issuerAddress: '' });
    expect(issues[0].code).toBe('I005');
  });

  it('I005: domicilio emisor presente → sin issues', () => {
    expect(checkIssuerAddress(VALID)).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // I006 — NIF cliente
  // -------------------------------------------------------------------------

  it('I006: NIF cliente ausente en operación B2B → error', () => {
    const issues = checkCustomerNif({
      ...VALID,
      customerNif: undefined,
      operationType: 'NATIONAL',
    });
    expect(issues[0].code).toBe('I006');
  });

  it('I006: NIF cliente ausente en exportación → sin issues', () => {
    // Las exportaciones no requieren NIF del cliente
    const issues = checkCustomerNif({
      ...VALID,
      customerNif: undefined,
      operationType: 'EXPORT',
      reportedTotal: 100,
    });
    expect(issues).toHaveLength(0);
  });

  it('I006: NIF cliente presente en INTRACOM → sin issues', () => {
    const issues = checkCustomerNif({
      ...VALID,
      customerNif: 'FR12345678',
      operationType: 'INTRACOM',
    });
    expect(issues).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // I007 — Nombre cliente
  // -------------------------------------------------------------------------

  it('I007: nombre cliente vacío → error', () => {
    const issues = checkCustomerName({ ...VALID, customerName: '' });
    expect(issues[0].code).toBe('I007');
  });

  it('I007: nombre cliente presente → sin issues', () => {
    expect(checkCustomerName(VALID)).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // I008 — Líneas de factura
  // -------------------------------------------------------------------------

  it('I008: sin líneas → error', () => {
    const issues = checkLineItems({ ...VALID, lineItems: [] });
    expect(issues[0].code).toBe('I008');
    expect(issues[0].message).toContain('al menos 1');
  });

  it('I008: línea con descripción vacía → error', () => {
    const issues = checkLineItems({
      ...VALID,
      lineItems: [{ ...BASE_LINE, description: '' }],
    });
    expect(issues.some((i) => i.code === 'I008')).toBe(true);
  });

  it('I008: línea con cantidad cero → error', () => {
    const issues = checkLineItems({
      ...VALID,
      lineItems: [{ ...BASE_LINE, quantity: 0 }],
    });
    expect(issues.some((i) => i.code === 'I008')).toBe(true);
  });

  it('I008: línea con precio negativo → error', () => {
    const issues = checkLineItems({
      ...VALID,
      lineItems: [{ ...BASE_LINE, unitPrice: -1 }],
    });
    expect(issues.some((i) => i.code === 'I008')).toBe(true);
  });

  it('I008: líneas válidas → sin issues', () => {
    expect(checkLineItems(VALID)).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // I009 — Tipo IVA válido
  // -------------------------------------------------------------------------

  it('I009: IVA al 15% (inválido) → error', () => {
    const issues = checkVatRate({
      ...VALID,
      lineItems: [{ ...BASE_LINE, vatRate: 15 }],
    });
    expect(issues[0].code).toBe('I009');
    expect(issues[0].message).toContain('0%, 4%, 10%, 21%');
  });

  it('I009: IVA al 0%, 4%, 10%, 21% → sin issues', () => {
    for (const rate of [0, 4, 10, 21]) {
      expect(checkVatRate({ ...VALID, lineItems: [{ ...BASE_LINE, vatRate: rate }] })).toHaveLength(0);
    }
  });

  // -------------------------------------------------------------------------
  // I010 — Base = suma de líneas
  // -------------------------------------------------------------------------

  it('I010: base declarada no coincide con suma → error', () => {
    const issues = checkBaseSum({ ...VALID, reportedBase: 900 }); // debería ser 1000
    expect(issues[0].code).toBe('I010');
    expect(issues[0].message).toContain('900.00€');
  });

  it('I010: base correcta → sin issues', () => {
    expect(checkBaseSum(VALID)).toHaveLength(0);
  });

  it('I010: base con descuento aplicado correctamente → sin issues', () => {
    // 1 unidad × 100€ con 10% dto = 90€ base
    const inv: InvoiceInput = {
      ...VALID,
      lineItems: [{ description: 'Producto', quantity: 1, unitPrice: 100, discountPercent: 10, vatRate: 21 }],
      reportedBase: 90,
      reportedVat: 18.9,
      reportedTotal: 108.9,
    };
    expect(checkBaseSum(inv)).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // I011 — Total = base + IVA - IRPF
  // -------------------------------------------------------------------------

  it('I011: total incorrecto (sin IRPF) → error', () => {
    const issues = checkTotalArithmetic({ ...VALID, reportedTotal: 1000 }); // falta el IVA
    expect(issues[0].code).toBe('I011');
  });

  it('I011: total correcto sin IRPF → sin issues', () => {
    expect(checkTotalArithmetic(VALID)).toHaveLength(0);
  });

  it('I011: total correcto con IRPF al 15% → sin issues', () => {
    // base=1000, IVA=210, IRPF=150 → total=1060
    const inv: InvoiceInput = {
      ...VALID,
      reportedBase: 1000,
      reportedVat: 210,
      reportedTotal: 1060,
      reportedIrpfPercent: 15,
    };
    expect(checkTotalArithmetic(inv)).toHaveLength(0);
  });

  it('I011: total incorrecto con IRPF → error', () => {
    const inv: InvoiceInput = {
      ...VALID,
      reportedBase: 1000,
      reportedVat: 210,
      reportedTotal: 1210, // ignora el IRPF
      reportedIrpfPercent: 15,
    };
    expect(checkTotalArithmetic(inv)[0].code).toBe('I011');
  });

  // -------------------------------------------------------------------------
  // I012 — Rectificativa con referencia
  // -------------------------------------------------------------------------

  it('I012: número tipo RECT sin referencia → error', () => {
    const issues = checkRectificativaRef({ ...VALID, invoiceNumber: 'RECT-001' });
    expect(issues[0].code).toBe('I012');
  });

  it('I012: número tipo R001 sin referencia → error', () => {
    const issues = checkRectificativaRef({ ...VALID, invoiceNumber: 'R2026-001' });
    expect(issues[0].code).toBe('I012');
  });

  it('I012: número tipo RECT con referencia → sin issues', () => {
    expect(
      checkRectificativaRef({
        ...VALID,
        invoiceNumber: 'RECT-001',
        rectifiesInvoiceNumber: 'F2026-001',
      }),
    ).toHaveLength(0);
  });

  it('I012: número normal sin referencia → sin issues', () => {
    expect(checkRectificativaRef({ ...VALID, invoiceNumber: 'F2026-001' })).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // I013 — Exención IVA con motivo
  // -------------------------------------------------------------------------

  it('I013: IVA 0% sin motivo → error', () => {
    const issues = checkExemptHasReason({
      ...VALID,
      lineItems: [{ ...BASE_LINE, vatRate: 0 }],
      vatExemptReason: undefined,
    });
    expect(issues[0].code).toBe('I013');
    expect(issues[0].message).toContain('art. 6.1.j');
  });

  it('I013: IVA 0% con motivo → sin issues', () => {
    expect(
      checkExemptHasReason({
        ...VALID,
        lineItems: [{ ...BASE_LINE, vatRate: 0 }],
        vatExemptReason: 'Art. 20.1.20 LIVA — servicio educativo exento',
      }),
    ).toHaveLength(0);
  });

  it('I013: IVA 21% sin motivo → sin issues (no aplica)', () => {
    expect(checkExemptHasReason(VALID)).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // I014 — Operación intracomunitaria con VAT ID
  // -------------------------------------------------------------------------

  it('I014: INTRACOM sin VAT ID válido → error', () => {
    const issues = checkIntracomVatId({
      ...VALID,
      operationType: 'INTRACOM',
      customerNif: '12345678Z', // NIF español, no VAT ID EU
    });
    expect(issues[0].code).toBe('I014');
  });

  it('I014: INTRACOM con VAT ID EU válido → sin issues', () => {
    expect(
      checkIntracomVatId({
        ...VALID,
        operationType: 'INTRACOM',
        customerNif: 'FR12345678',
      }),
    ).toHaveLength(0);
  });

  it('I014: operación NATIONAL → sin issues (no aplica)', () => {
    expect(checkIntracomVatId({ ...VALID, operationType: 'NATIONAL' })).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // I015 — Retención IRPF en rango
  // -------------------------------------------------------------------------

  it('I015: IRPF al 25% (fuera de rango) → error', () => {
    const issues = checkIrpfRange({ ...VALID, reportedIrpfPercent: 25 });
    expect(issues[0].code).toBe('I015');
  });

  it('I015: IRPF al -1% (negativo) → error', () => {
    const issues = checkIrpfRange({ ...VALID, reportedIrpfPercent: -1 });
    expect(issues[0].code).toBe('I015');
  });

  it('I015: IRPF al 15% → sin issues', () => {
    expect(checkIrpfRange({ ...VALID, reportedIrpfPercent: 15 })).toHaveLength(0);
  });

  it('I015: IRPF al 7% (nuevos autónomos) → sin issues', () => {
    expect(checkIrpfRange({ ...VALID, reportedIrpfPercent: 7 })).toHaveLength(0);
  });

  it('I015: IRPF al 21% (máximo) → sin issues', () => {
    expect(checkIrpfRange({ ...VALID, reportedIrpfPercent: 21 })).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // Orquestador: score y acumulación
  // -------------------------------------------------------------------------

  it('score: 1 error → score=90', () => {
    const result = validateInvoice({ ...VALID, invoiceNumber: '' }, { today: TODAY });
    expect(result.errorCount).toBe(1);
    expect(result.score).toBe(90);
    expect(result.ok).toBe(false);
  });

  it('score: 3 errores → score=70', () => {
    const result = validateInvoice(
      { ...VALID, invoiceNumber: '', issuerName: '', issuerAddress: '' },
      { today: TODAY },
    );
    expect(result.errorCount).toBe(3);
    expect(result.score).toBe(70);
  });

  it('score: mínimo 0 (no negativo)', () => {
    // Factura completamente vacía dispara muchos errores
    const empty: InvoiceInput = {
      invoiceNumber: '',
      issueDate: '',
      issuerNif: 'INVALIDO',
      issuerName: '',
      issuerAddress: '',
      customerName: '',
      lineItems: [],
      reportedBase: 0,
      reportedVat: 0,
      reportedTotal: 0,
    };
    const result = validateInvoice(empty, { today: TODAY });
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.ok).toBe(false);
  });

  it('today por defecto usa la fecha real (no futura para hoy)', () => {
    // Sin pasar today, una factura con fecha pasada debe ser válida
    const result = validateInvoice({ ...VALID, issueDate: '2026-01-01' });
    expect(result.issues.filter((i) => i.code === 'I002')).toHaveLength(0);
  });
});
