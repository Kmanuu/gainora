// ============================================================================
// invoiceComplianceValidator.ts — Validador conformidad legal factura España
// ============================================================================
// Verifica que una factura cumple los requisitos del Reglamento de
// Facturación (RD 1619/2012) y la normativa Verifactu (RD 1007/2023).
// Es la línea de defensa final ANTES de emitir: si una regla falla, la
// factura NO debería emitirse hasta corregir.
//
// Reglas (campo afectado):
//
//   I001  invoiceNumber          — número correlativo obligatorio.
//   I002  issueDate              — fecha emisión obligatoria y no futura.
//   I003  issuerNif              — NIF emisor válido formato ES.
//   I004  issuerName             — nombre/razón social emisor obligatorio.
//   I005  issuerAddress          — domicilio emisor obligatorio.
//   I006  customerNif            — NIF cliente obligatorio para B2B (>3.005,06€
//                                  ó intracomunitario ó cualquier persona
//                                  jurídica).
//   I007  customerName           — nombre cliente obligatorio.
//   I008  lineItems              — al menos 1 línea con descripción, qty,
//                                  precio unit, base, IVA.
//   I009  vatRateValid           — todos los IVA en {0, 4, 10, 21}.
//   I010  baseEqualsLineSum      — base = Σ(qty × price - descuentos).
//   I011  totalEqualsBasePlusVat — total = base + IVA - IRPF.
//   I012  rectificativaHasRef    — si es rectificativa, debe referenciar
//                                  factura original.
//   I013  vatExemptHasReason     — si tipo 0, debe indicar motivo exención.
//   I014  intracomNeedsVATId     — operación intracomunitaria requiere VAT ID
//                                  del cliente (formato 2 letras + dígitos).
//   I015  irpfWithholdingValid   — IRPF entre 0% y 21%.
//
// Funciones puras: reciben Invoice in-memory, devuelven lista de issues.
// ============================================================================

export type InvoiceIssueCode =
  | 'I001'
  | 'I002'
  | 'I003'
  | 'I004'
  | 'I005'
  | 'I006'
  | 'I007'
  | 'I008'
  | 'I009'
  | 'I010'
  | 'I011'
  | 'I012'
  | 'I013'
  | 'I014'
  | 'I015';

export interface InvoiceLine {
  description: string;
  quantity: number;
  unitPrice: number;
  discountPercent?: number;
  vatRate: number;
}

export type OperationType = 'NATIONAL' | 'INTRACOM' | 'EXPORT' | 'EXEMPT';

export interface InvoiceInput {
  invoiceNumber: string;
  issueDate: string; // YYYY-MM-DD
  issuerNif: string;
  issuerName: string;
  issuerAddress: string;
  customerNif?: string;
  customerName: string;
  customerCountry?: string; // ISO 2 letras
  lineItems: InvoiceLine[];
  /** Calculados — los validamos vs líneas. */
  reportedBase: number;
  reportedVat: number;
  reportedTotal: number;
  reportedIrpfPercent?: number;
  operationType?: OperationType;
  /** Si es rectificativa: referencia a la factura corregida. */
  rectifiesInvoiceNumber?: string;
  /** Si tiene tipo 0%, motivo de exención. */
  vatExemptReason?: string;
}

export interface InvoiceIssue {
  code: InvoiceIssueCode;
  severity: 'error' | 'warning';
  field: string;
  message: string;
}

export interface InvoiceValidationResult {
  ok: boolean;
  errorCount: number;
  warningCount: number;
  issues: InvoiceIssue[];
  /** Score 0-100, cada error -10 cada warning -3. */
  score: number;
}

// ---- helpers --------------------------------------------------------------

const VALID_VAT_RATES = [0, 4, 10, 21];
const TOL = 0.02;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function isValidSpanishNif(nif: string): boolean {
  // NIF/NIE/CIF — patrón simplificado letras+dígitos+letra final
  if (!nif) return false;
  const cleaned = nif.toUpperCase().replace(/[\s-]/g, '');
  // Persona física: 8 dígitos + letra
  if (/^\d{8}[A-Z]$/.test(cleaned)) {
    const letters = 'TRWAGMYFPDXBNJZSQVHLCKE';
    const num = parseInt(cleaned.slice(0, 8), 10);
    return cleaned[8] === letters[num % 23];
  }
  // NIE: X/Y/Z + 7 dígitos + letra
  if (/^[XYZ]\d{7}[A-Z]$/.test(cleaned)) {
    const letters = 'TRWAGMYFPDXBNJZSQVHLCKE';
    const prefix = { X: '0', Y: '1', Z: '2' }[cleaned[0] as 'X' | 'Y' | 'Z']!;
    const num = parseInt(prefix + cleaned.slice(1, 8), 10);
    return cleaned[8] === letters[num % 23];
  }
  // CIF: letra + 7 dígitos + letra/dígito (no validamos checksum aquí)
  if (/^[ABCDEFGHJKLMNPQRSUVW]\d{7}[A-J0-9]$/.test(cleaned)) {
    return true;
  }
  return false;
}

function isValidVatId(vatId: string): boolean {
  // VAT EU: 2 letras + 2-12 dígitos/letras
  return /^[A-Z]{2}[0-9A-Z]{2,12}$/.test(vatId.replace(/[\s-]/g, '').toUpperCase());
}

function isFutureDate(iso: string, today: string): boolean {
  return iso > today;
}

// ---- reglas individuales --------------------------------------------------

export function checkInvoiceNumber(inv: InvoiceInput): InvoiceIssue[] {
  if (!inv.invoiceNumber || inv.invoiceNumber.trim().length === 0) {
    return [
      {
        code: 'I001',
        severity: 'error',
        field: 'invoiceNumber',
        message: 'Falta el número de factura (obligatorio art. 6.1.a RD 1619/2012).',
      },
    ];
  }
  return [];
}

export function checkIssueDate(inv: InvoiceInput, today: string): InvoiceIssue[] {
  if (!inv.issueDate) {
    return [
      {
        code: 'I002',
        severity: 'error',
        field: 'issueDate',
        message: 'Falta fecha de emisión.',
      },
    ];
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inv.issueDate)) {
    return [
      {
        code: 'I002',
        severity: 'error',
        field: 'issueDate',
        message: 'Fecha de emisión con formato inválido (esperado YYYY-MM-DD).',
      },
    ];
  }
  if (isFutureDate(inv.issueDate, today)) {
    return [
      {
        code: 'I002',
        severity: 'error',
        field: 'issueDate',
        message: 'La fecha de emisión es futura — no permitido.',
      },
    ];
  }
  return [];
}

export function checkIssuerNif(inv: InvoiceInput): InvoiceIssue[] {
  if (!inv.issuerNif || !isValidSpanishNif(inv.issuerNif)) {
    return [
      {
        code: 'I003',
        severity: 'error',
        field: 'issuerNif',
        message: 'NIF emisor inválido o ausente.',
      },
    ];
  }
  return [];
}

export function checkIssuerName(inv: InvoiceInput): InvoiceIssue[] {
  if (!inv.issuerName || inv.issuerName.trim().length === 0) {
    return [
      {
        code: 'I004',
        severity: 'error',
        field: 'issuerName',
        message: 'Falta nombre o razón social del emisor.',
      },
    ];
  }
  return [];
}

export function checkIssuerAddress(inv: InvoiceInput): InvoiceIssue[] {
  if (!inv.issuerAddress || inv.issuerAddress.trim().length === 0) {
    return [
      {
        code: 'I005',
        severity: 'error',
        field: 'issuerAddress',
        message: 'Falta domicilio fiscal del emisor.',
      },
    ];
  }
  return [];
}

export function checkCustomerNif(inv: InvoiceInput): InvoiceIssue[] {
  const total = inv.reportedTotal;
  const isB2B = !!inv.customerNif || (inv.operationType ?? 'NATIONAL') !== 'EXPORT';
  const requiresNif = inv.operationType === 'INTRACOM' || total >= 3005.06 || isB2B;
  if (!requiresNif) return [];

  if (!inv.customerNif || inv.customerNif.trim().length === 0) {
    return [
      {
        code: 'I006',
        severity: 'error',
        field: 'customerNif',
        message: `Falta NIF/CIF del cliente (obligatorio para operaciones B2B${total >= 3005.06 ? ' o ≥3.005,06€' : ''}).`,
      },
    ];
  }
  return [];
}

export function checkCustomerName(inv: InvoiceInput): InvoiceIssue[] {
  if (!inv.customerName || inv.customerName.trim().length === 0) {
    return [
      {
        code: 'I007',
        severity: 'error',
        field: 'customerName',
        message: 'Falta nombre del cliente.',
      },
    ];
  }
  return [];
}

export function checkLineItems(inv: InvoiceInput): InvoiceIssue[] {
  if (!inv.lineItems || inv.lineItems.length === 0) {
    return [
      {
        code: 'I008',
        severity: 'error',
        field: 'lineItems',
        message: 'La factura no tiene líneas — al menos 1 obligatoria.',
      },
    ];
  }
  const issues: InvoiceIssue[] = [];
  inv.lineItems.forEach((line, i) => {
    if (!line.description || line.description.trim().length === 0) {
      issues.push({
        code: 'I008',
        severity: 'error',
        field: `lineItems[${i}].description`,
        message: `Línea ${i + 1}: falta descripción.`,
      });
    }
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
      issues.push({
        code: 'I008',
        severity: 'error',
        field: `lineItems[${i}].quantity`,
        message: `Línea ${i + 1}: cantidad inválida (${line.quantity}).`,
      });
    }
    if (!Number.isFinite(line.unitPrice) || line.unitPrice < 0) {
      issues.push({
        code: 'I008',
        severity: 'error',
        field: `lineItems[${i}].unitPrice`,
        message: `Línea ${i + 1}: precio unitario inválido.`,
      });
    }
  });
  return issues;
}

export function checkVatRate(inv: InvoiceInput): InvoiceIssue[] {
  const bad = inv.lineItems.filter((l) => !VALID_VAT_RATES.includes(l.vatRate));
  if (bad.length === 0) return [];
  return [
    {
      code: 'I009',
      severity: 'error',
      field: 'lineItems[*].vatRate',
      message: `Tipo IVA inválido en ${bad.length} línea(s). Válidos: 0%, 4%, 10%, 21%.`,
    },
  ];
}

export function checkBaseSum(inv: InvoiceInput): InvoiceIssue[] {
  const sum = inv.lineItems.reduce((acc, l) => {
    const gross = l.quantity * l.unitPrice;
    const net = gross * (1 - (l.discountPercent ?? 0) / 100);
    return acc + net;
  }, 0);
  const expected = round2(sum);
  if (Math.abs(expected - inv.reportedBase) > TOL) {
    return [
      {
        code: 'I010',
        severity: 'error',
        field: 'reportedBase',
        message: `La base declarada (${inv.reportedBase.toFixed(2)}€) no coincide con la suma de líneas (${expected.toFixed(2)}€).`,
      },
    ];
  }
  return [];
}

export function checkTotalArithmetic(inv: InvoiceInput): InvoiceIssue[] {
  const irpfRate = inv.reportedIrpfPercent ?? 0;
  const irpf = round2(inv.reportedBase * (irpfRate / 100));
  const expectedTotal = round2(inv.reportedBase + inv.reportedVat - irpf);
  if (Math.abs(expectedTotal - inv.reportedTotal) > TOL) {
    return [
      {
        code: 'I011',
        severity: 'error',
        field: 'reportedTotal',
        message: `Total declarado (${inv.reportedTotal.toFixed(2)}€) ≠ base + IVA − IRPF (${expectedTotal.toFixed(2)}€).`,
      },
    ];
  }
  return [];
}

export function checkRectificativaRef(inv: InvoiceInput): InvoiceIssue[] {
  // Heurística: si el número empieza por "R", "RECT" o tiene flag, es rectificativa
  const looksRect = /^R/i.test(inv.invoiceNumber) || /rect/i.test(inv.invoiceNumber);
  if (looksRect && !inv.rectifiesInvoiceNumber) {
    return [
      {
        code: 'I012',
        severity: 'error',
        field: 'rectifiesInvoiceNumber',
        message: 'Factura rectificativa sin referencia a la factura original.',
      },
    ];
  }
  return [];
}

export function checkExemptHasReason(inv: InvoiceInput): InvoiceIssue[] {
  const hasZero = inv.lineItems.some((l) => l.vatRate === 0);
  if (hasZero && (!inv.vatExemptReason || inv.vatExemptReason.trim().length === 0)) {
    return [
      {
        code: 'I013',
        severity: 'error',
        field: 'vatExemptReason',
        message: 'Tipo IVA 0% sin motivo de exención (art. 6.1.j RD 1619/2012).',
      },
    ];
  }
  return [];
}

export function checkIntracomVatId(inv: InvoiceInput): InvoiceIssue[] {
  if (inv.operationType !== 'INTRACOM') return [];
  if (!inv.customerNif || !isValidVatId(inv.customerNif)) {
    return [
      {
        code: 'I014',
        severity: 'error',
        field: 'customerNif',
        message:
          'Operación intracomunitaria requiere VAT ID del cliente (formato 2 letras + dígitos).',
      },
    ];
  }
  return [];
}

export function checkIrpfRange(inv: InvoiceInput): InvoiceIssue[] {
  const irpf = inv.reportedIrpfPercent ?? 0;
  if (irpf < 0 || irpf > 21) {
    return [
      {
        code: 'I015',
        severity: 'error',
        field: 'reportedIrpfPercent',
        message: `Retención IRPF ${irpf}% fuera de rango razonable (0-21%).`,
      },
    ];
  }
  if (irpf === 0) {
    // No es error, sólo info — el typing es 'warning' como cercano.
    return [];
  }
  return [];
}

// ---- orquestador ----------------------------------------------------------

export interface ValidateInvoiceOptions {
  /** Fecha de referencia (YYYY-MM-DD) para chequear futuro. Default = hoy. */
  today?: string;
}

export function validateInvoice(
  inv: InvoiceInput,
  options: ValidateInvoiceOptions = {},
): InvoiceValidationResult {
  const today = options.today ?? new Date().toISOString().slice(0, 10);
  const issues: InvoiceIssue[] = [
    ...checkInvoiceNumber(inv),
    ...checkIssueDate(inv, today),
    ...checkIssuerNif(inv),
    ...checkIssuerName(inv),
    ...checkIssuerAddress(inv),
    ...checkCustomerNif(inv),
    ...checkCustomerName(inv),
    ...checkLineItems(inv),
    ...checkVatRate(inv),
    ...checkBaseSum(inv),
    ...checkTotalArithmetic(inv),
    ...checkRectificativaRef(inv),
    ...checkExemptHasReason(inv),
    ...checkIntracomVatId(inv),
    ...checkIrpfRange(inv),
  ];

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const score = Math.max(0, 100 - errorCount * 10 - warningCount * 3);

  return {
    ok: errorCount === 0,
    errorCount,
    warningCount,
    issues,
    score,
  };
}
