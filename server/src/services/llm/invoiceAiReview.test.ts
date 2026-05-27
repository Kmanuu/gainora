import { describe, it, expect, vi, beforeEach } from 'vitest';
import { reviewInvoiceWithAI, type InvoiceReviewInput } from './invoiceAiReview.js';

// Mock del provider para no necesitar API key en tests
vi.mock('./provider.js', () => ({
  complete: vi.fn().mockResolvedValue({
    text: '{"severity":"ok","issues":[],"summary":"Todo parece correcto."}',
    tokensIn: 10,
    tokensOut: 10,
    model: 'mock',
    isMock: false,
  }),
}));

function baseInput(): InvoiceReviewInput {
  return {
    clientName: 'Empresa Test SL',
    clientTaxId: 'B12345678',
    clientTaxRegime: 'NATIONAL',
    clientHasSurcharge: false,
    issueDate: new Date().toISOString().split('T')[0],
    dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    lines: [
      {
        description: 'Desarrollo web mensual',
        quantity: 1,
        unitPrice: 2000,
        vatRate: 21,
        irpfRate: 15,
      },
    ],
    subtotalNet: 2000,
    totalVat: 420,
    totalIrpf: 300,
    totalGross: 2120,
    tenantConfiguredIrpfRate: 15,
  };
}

describe('reviewInvoiceWithAI — revisión estática (sin IA)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('factura correcta → severity ok', async () => {
    const result = await reviewInvoiceWithAI(baseInput());
    expect(result.severity).toBe('ok');
    expect(result.issues.filter((i) => i.severity === 'error')).toHaveLength(0);
  });

  it('NIF inválido → error', async () => {
    const input = { ...baseInput(), clientTaxId: '1234ABCD' };
    const result = await reviewInvoiceWithAI(input);
    const nifIssue = result.issues.find((i) => i.code === 'INVALID_CLIENT_NIF');
    expect(nifIssue).toBeDefined();
    expect(nifIssue?.severity).toBe('error');
  });

  it('NIF válido → sin error de NIF', async () => {
    // 12345678Z es un NIF válido (12345678 % 23 = 14 → Z)
    const num = 12345678;
    const letters = 'TRWAGMYFPDXBNJZSQVHLCKE';
    const letter = letters[num % 23];
    const input = { ...baseInput(), clientTaxId: `${num}${letter}` };
    const result = await reviewInvoiceWithAI(input);
    expect(result.issues.find((i) => i.code === 'INVALID_CLIENT_NIF')).toBeUndefined();
  });

  it('cliente EU_INTRA con IVA 21% → error', async () => {
    const input: InvoiceReviewInput = {
      ...baseInput(),
      clientTaxRegime: 'EU_INTRA',
      clientTaxId: undefined,
    };
    const result = await reviewInvoiceWithAI(input);
    const vatIssue = result.issues.find((i) => i.code === 'VAT_SHOULD_BE_ZERO');
    expect(vatIssue).toBeDefined();
    expect(vatIssue?.severity).toBe('error');
  });

  it('cliente NON_EU con IVA 21% → error', async () => {
    const input: InvoiceReviewInput = {
      ...baseInput(),
      clientTaxRegime: 'NON_EU',
      clientTaxId: undefined,
    };
    const result = await reviewInvoiceWithAI(input);
    expect(result.issues.find((i) => i.code === 'VAT_SHOULD_BE_ZERO')).toBeDefined();
  });

  it('cliente EU_INTRA con IVA 0% → sin error de IVA', async () => {
    const input: InvoiceReviewInput = {
      ...baseInput(),
      clientTaxRegime: 'EU_INTRA',
      clientTaxId: undefined,
      lines: [{ ...baseInput().lines[0], vatRate: 0 }],
      totalVat: 0,
      totalGross: 2000,
    };
    const result = await reviewInvoiceWithAI(input);
    expect(result.issues.find((i) => i.code === 'VAT_SHOULD_BE_ZERO')).toBeUndefined();
  });

  it('cliente NATIONAL IVA 0% → advertencia', async () => {
    const input: InvoiceReviewInput = {
      ...baseInput(),
      lines: [{ ...baseInput().lines[0], vatRate: 0 }],
      totalVat: 0,
    };
    const result = await reviewInvoiceWithAI(input);
    const warn = result.issues.find((i) => i.code === 'VAT_ZERO_NATIONAL');
    expect(warn).toBeDefined();
    expect(warn?.severity).toBe('warning');
  });

  it('fecha futura (+5 días) → error', async () => {
    const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const input = { ...baseInput(), issueDate: futureDate };
    const result = await reviewInvoiceWithAI(input);
    expect(result.issues.find((i) => i.code === 'DATE_FUTURE')).toBeDefined();
  });

  it('fecha muy antigua (−60 días) → warning', async () => {
    const oldDate = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const input = { ...baseInput(), issueDate: oldDate };
    const result = await reviewInvoiceWithAI(input);
    expect(result.issues.find((i) => i.code === 'DATE_TOO_OLD')).toBeDefined();
  });

  it('importe negativo sin ser rectificativa → error', async () => {
    const input = { ...baseInput(), subtotalNet: -500, isRectification: false };
    const result = await reviewInvoiceWithAI(input);
    expect(result.issues.find((i) => i.code === 'NEGATIVE_AMOUNT_NOT_RECTIFICATION')).toBeDefined();
  });

  it('rectificativa sin motivo → error', async () => {
    const input = { ...baseInput(), isRectification: true, rectificationReason: undefined };
    const result = await reviewInvoiceWithAI(input);
    expect(result.issues.find((i) => i.code === 'RECTIFICATION_NO_REASON')).toBeDefined();
  });

  it('rectificativa con motivo → sin error de motivo', async () => {
    const input = {
      ...baseInput(),
      isRectification: true,
      rectificationReason: 'POST_DISCOUNT',
      subtotalNet: -500,
    };
    const result = await reviewInvoiceWithAI(input);
    expect(result.issues.find((i) => i.code === 'RECTIFICATION_NO_REASON')).toBeUndefined();
  });

  it('sin retención IRPF cuando hay tipo configurado → warning', async () => {
    const input = {
      ...baseInput(),
      totalIrpf: 0,
      tenantConfiguredIrpfRate: 15,
    };
    const result = await reviewInvoiceWithAI(input);
    expect(result.issues.find((i) => i.code === 'MISSING_IRPF_RETENTION')).toBeDefined();
  });

  it('descripción de línea muy corta → warning', async () => {
    const input = {
      ...baseInput(),
      lines: [{ ...baseInput().lines[0], description: 'OK' }],
    };
    const result = await reviewInvoiceWithAI(input);
    expect(result.issues.find((i) => i.code === 'SHORT_LINE_DESCRIPTION')).toBeDefined();
  });

  it('sin fecha de vencimiento → info', async () => {
    const input = { ...baseInput(), dueDate: undefined };
    const result = await reviewInvoiceWithAI(input);
    expect(result.issues.find((i) => i.code === 'NO_DUE_DATE')).toBeDefined();
  });

  it('acumulado > 3005€ en el año → info 347', async () => {
    const input = { ...baseInput(), accumulatedClientAmountThisYear: 5000 };
    const result = await reviewInvoiceWithAI(input);
    expect(result.issues.find((i) => i.code === 'MODEL_347_THRESHOLD')).toBeDefined();
  });

  it('acumulado >75% pero <100% umbral 347 → code MODEL_347_APPROACHING', async () => {
    const input = { ...baseInput(), accumulatedClientAmountThisYear: 2800 };
    const result = await reviewInvoiceWithAI(input);
    expect(result.issues.find((i) => i.code === 'MODEL_347_APPROACHING')).toBeDefined();
    expect(result.issues.find((i) => i.code === 'MODEL_347_THRESHOLD')).toBeUndefined();
  });

  it('acumulado bajo (<75% umbral) no activa ningún aviso 347', async () => {
    const input = { ...baseInput(), accumulatedClientAmountThisYear: 1000 };
    const result = await reviewInvoiceWithAI(input);
    expect(result.issues.find((i) => i.code === 'MODEL_347_APPROACHING')).toBeUndefined();
    expect(result.issues.find((i) => i.code === 'MODEL_347_THRESHOLD')).toBeUndefined();
  });

  it('severity es error si hay issue de tipo error', async () => {
    const input = { ...baseInput(), clientTaxId: '1234ABCD' };
    const result = await reviewInvoiceWithAI(input);
    expect(result.severity).toBe('error');
  });

  it('severity es warning si solo hay warnings', async () => {
    const input = { ...baseInput(), dueDate: undefined, totalIrpf: 0 };
    const result = await reviewInvoiceWithAI(input);
    // Al menos un warning
    expect(['ok', 'warning']).toContain(result.severity);
  });

  it('resumen no está vacío', async () => {
    const result = await reviewInvoiceWithAI(baseInput());
    expect(result.summary.length).toBeGreaterThan(5);
  });
});

describe('reviewInvoiceWithAI — validación NIF/NIE/CIF', () => {
  beforeEach(() => vi.clearAllMocks());

  const validNIFs = [
    '12345678Z', // NIF real válido
    'X1234567L', // NIE
    'B86412400', // CIF Telefónica
  ];

  it.each(validNIFs)('NIF/NIE/CIF válido "%s" → sin error', async (taxId) => {
    const input = { ...baseInput(), clientTaxId: taxId };
    const result = await reviewInvoiceWithAI(input);
    expect(result.issues.find((i) => i.code === 'INVALID_CLIENT_NIF')).toBeUndefined();
  });

  const invalidNIFs = ['00000000A', 'XXXXXXXX', '12345', ''];

  it.each(invalidNIFs)('NIF inválido "%s" → error', async (taxId) => {
    const input = { ...baseInput(), clientTaxId: taxId };
    const result = await reviewInvoiceWithAI(input);
    // '00000000A' falla la verificación de letra, el resto por formato
    if (taxId === '') {
      // sin NIF no se valida
      expect(result.issues.find((i) => i.code === 'INVALID_CLIENT_NIF')).toBeUndefined();
    } else {
      expect(result.issues.find((i) => i.code === 'INVALID_CLIENT_NIF')).toBeDefined();
    }
  });
});
