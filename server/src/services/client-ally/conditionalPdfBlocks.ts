// ============================================================================
// conditionalPdfBlocks.ts — Plantillas PDF de factura con lógica condicional
// ============================================================================
// PLAN_UNICIDAD Ola U7.2 — Holded permite editar plantilla PDF pero solo
// con campos fijos. Gainora añade lógica condicional:
//   - "Muestra línea retención IRPF SOLO si irpfRate > 0"
//   - "Muestra recargo equivalencia SOLO si cliente.hasSurcharge"
//   - "Muestra texto exención intracom SOLO si taxRegime = EU_INTRA"
//
// Función pura: dada factura + reglas condicionales, decide qué bloques
// renderizar. El PDF builder real (pdfkit) consume el output.
// ============================================================================

export interface InvoiceContext {
  /** Importe neto */
  netAmount: number;
  /** IVA repercutido total */
  vatAmount: number;
  /** Tipo IVA aplicado (0, 4, 10, 21) */
  vatRate: number;
  /** % retención IRPF — 0 si sin retención */
  irpfRate: number;
  /** Importe retención IRPF */
  irpfAmount: number;
  /** Recargo equivalencia (si aplica) */
  surchargeAmount: number;
  /** Régimen del cliente */
  clientTaxRegime: 'NATIONAL' | 'EU_INTRA' | 'NON_EU';
  /** Si el cliente tiene recargo equivalencia */
  clientHasSurcharge: boolean;
  /** Total final (después de retención) */
  totalAmount: number;
  /** Concepto de la factura */
  concept: string;
}

export type BlockKind =
  | 'header'
  | 'emisor-info'
  | 'cliente-info'
  | 'concept-table'
  | 'subtotal'
  | 'vat-line'
  | 'surcharge-line'
  | 'irpf-line'
  | 'total'
  | 'legal-note-intracom'
  | 'legal-note-export'
  | 'legal-note-iva-exempt'
  | 'legal-note-recargo-equiv'
  | 'verifactu-qr'
  | 'footer-payment-info';

export interface PdfBlock {
  kind: BlockKind;
  /** Si se debe renderizar */
  visible: boolean;
  /** Datos para el renderer */
  data: Record<string, unknown>;
  /** Razón por la que está visible/invisible — útil para debug */
  reason?: string;
}

/**
 * Decide qué bloques mostrar en el PDF de una factura.
 * Cada bloque tiene una condición clara — no hay "ifs" desperdigados
 * en el renderer.
 */
export function buildPdfBlocks(ctx: InvoiceContext): PdfBlock[] {
  const blocks: PdfBlock[] = [];

  // Cabecera + datos: SIEMPRE visibles
  blocks.push({ kind: 'header', visible: true, data: {} });
  blocks.push({ kind: 'emisor-info', visible: true, data: {} });
  blocks.push({ kind: 'cliente-info', visible: true, data: {} });
  blocks.push({
    kind: 'concept-table',
    visible: true,
    data: { concept: ctx.concept, netAmount: ctx.netAmount },
  });
  blocks.push({
    kind: 'subtotal',
    visible: true,
    data: { amount: ctx.netAmount },
  });

  // IVA: visible salvo casos exentos
  const isVatExempt = ctx.clientTaxRegime !== 'NATIONAL' || ctx.vatRate === 0;
  blocks.push({
    kind: 'vat-line',
    visible: !isVatExempt,
    data: { vatRate: ctx.vatRate, vatAmount: ctx.vatAmount },
    reason: isVatExempt ? 'cliente exento de IVA (intracom o no-EU o tipo 0)' : 'IVA estándar',
  });

  // Recargo equivalencia: solo si cliente lo tiene
  blocks.push({
    kind: 'surcharge-line',
    visible: ctx.clientHasSurcharge && ctx.surchargeAmount > 0,
    data: { surchargeAmount: ctx.surchargeAmount },
    reason: ctx.clientHasSurcharge ? 'cliente con recargo equivalencia' : 'cliente sin recargo',
  });

  // IRPF: solo si retención > 0
  blocks.push({
    kind: 'irpf-line',
    visible: ctx.irpfRate > 0,
    data: { irpfRate: ctx.irpfRate, irpfAmount: ctx.irpfAmount },
    reason: ctx.irpfRate > 0 ? `retención ${ctx.irpfRate}%` : 'sin retención',
  });

  // Total: SIEMPRE
  blocks.push({
    kind: 'total',
    visible: true,
    data: { amount: ctx.totalAmount },
  });

  // Notas legales condicionales
  blocks.push({
    kind: 'legal-note-intracom',
    visible: ctx.clientTaxRegime === 'EU_INTRA',
    data: {
      text: 'Operación intracomunitaria exenta de IVA según Art. 25 LIVA. Sujeto pasivo invertido.',
    },
    reason: 'cliente EU intracomunitario',
  });

  blocks.push({
    kind: 'legal-note-export',
    visible: ctx.clientTaxRegime === 'NON_EU',
    data: {
      text: 'Operación de exportación exenta de IVA según Art. 21 LIVA.',
    },
    reason: 'cliente fuera UE (exportación)',
  });

  blocks.push({
    kind: 'legal-note-iva-exempt',
    visible: ctx.vatRate === 0 && ctx.clientTaxRegime === 'NATIONAL',
    data: {
      text: 'Operación exenta de IVA — citar artículo específico de Art. 20 LIVA aplicable.',
    },
    reason: 'IVA 0% con cliente nacional',
  });

  blocks.push({
    kind: 'legal-note-recargo-equiv',
    visible: ctx.clientHasSurcharge,
    data: {
      text: 'Cliente sujeto al recargo de equivalencia (Art. 161 LIVA).',
    },
    reason: 'cliente recargo equivalencia',
  });

  // Verifactu QR — visible si Gainora envía a AEAT
  blocks.push({
    kind: 'verifactu-qr',
    visible: true,
    data: {},
    reason: 'siempre en facturas oficiales',
  });

  // Footer datos de pago
  blocks.push({
    kind: 'footer-payment-info',
    visible: true,
    data: {},
  });

  return blocks;
}

/**
 * Filtra solo los bloques visibles para pasarlos al renderer.
 */
export function visibleBlocks(blocks: PdfBlock[]): PdfBlock[] {
  return blocks.filter((b) => b.visible);
}
