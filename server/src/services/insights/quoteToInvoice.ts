// ============================================================================
// quoteToInvoice.ts — Convierte un presupuesto aceptado en factura
// ============================================================================
// El autónomo envía un presupuesto, el cliente lo acepta. Este servicio
// convierte ese presupuesto en factura completa, manteniendo el rastro:
//
//   - Genera líneas equivalentes
//   - Aplica el IVA configurado
//   - Marca la factura con quote_origin_id para auditoría
//   - Si hay un anticipo previo, lo aplica como pago a cuenta
//   - Calcula la fecha de vencimiento según payment_terms
// ============================================================================

export interface QuoteLine {
  description: string;
  quantity: number;
  unitPrice: number;
  vatRate: number;
  discountPercent?: number;
}

export interface QuoteInput {
  id: string;
  quoteNumber: string;
  /** YYYY-MM-DD presupuesto creado. */
  createdAt: string;
  /** YYYY-MM-DD presupuesto aceptado por el cliente. */
  acceptedAt: string;
  clientId: string;
  clientName: string;
  clientNif: string;
  lines: QuoteLine[];
  /** Anticipo cobrado (si lo hay). */
  prepayment?: number;
  /** Días de pago tras emisión factura. */
  paymentTermsDays?: number;
  /** Notas opcionales. */
  notes?: string;
}

export interface ConvertedInvoice {
  /** ID determinista derivado del presupuesto. */
  derivedFromQuoteId: string;
  /** Número de factura propuesto (se completa con la serie real al persistir). */
  proposedInvoiceNumber: string;
  /** YYYY-MM-DD fecha emisión. */
  issueDate: string;
  /** YYYY-MM-DD fecha de vencimiento. */
  dueDate: string;
  clientId: string;
  clientName: string;
  clientNif: string;
  lines: Array<QuoteLine & { lineTotal: number; lineVat: number }>;
  /** Base imponible total. */
  totalBase: number;
  /** Cuota IVA total. */
  totalVat: number;
  /** Total bruto (base + IVA). */
  totalGross: number;
  /** Anticipo aplicado. */
  prepaymentApplied: number;
  /** Total a cobrar (después de anticipo). */
  netAmountDue: number;
  /** Notas mantenidas. */
  notes?: string;
}

// ---- helpers --------------------------------------------------------------

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function addDays(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// ---- API ------------------------------------------------------------------

export function convertQuoteToInvoice(
  quote: QuoteInput,
  options: { today?: string; series?: string } = {},
): ConvertedInvoice {
  const issueDate = options.today ?? new Date().toISOString().slice(0, 10);
  const dueDate = addDays(issueDate, quote.paymentTermsDays ?? 30);

  const lines = quote.lines.map((l) => {
    const gross = l.quantity * l.unitPrice;
    const discounted = gross * (1 - (l.discountPercent ?? 0) / 100);
    const lineBase = round2(discounted);
    const lineVat = round2(lineBase * (l.vatRate / 100));
    return {
      ...l,
      lineTotal: lineBase,
      lineVat,
    };
  });

  const totalBase = round2(lines.reduce((a, l) => a + l.lineTotal, 0));
  const totalVat = round2(lines.reduce((a, l) => a + l.lineVat, 0));
  const totalGross = round2(totalBase + totalVat);
  const prepaymentApplied = round2(quote.prepayment ?? 0);
  const netAmountDue = round2(Math.max(0, totalGross - prepaymentApplied));

  const series = options.series ?? new Date(issueDate).getUTCFullYear().toString();
  const proposedInvoiceNumber = `${series}/__NEXT__`; // placeholder, lo sustituirá invoiceSeriesAutoNumbering

  return {
    derivedFromQuoteId: quote.id,
    proposedInvoiceNumber,
    issueDate,
    dueDate,
    clientId: quote.clientId,
    clientName: quote.clientName,
    clientNif: quote.clientNif,
    lines,
    totalBase,
    totalVat,
    totalGross,
    prepaymentApplied,
    netAmountDue,
    notes: quote.notes,
  };
}
