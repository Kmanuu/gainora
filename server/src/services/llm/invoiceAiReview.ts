// ============================================================================
// invoiceAiReview.ts — Revisión proactiva de facturas borrador con IA
// ============================================================================
// Recibe los datos de una factura antes de emitirla y devuelve un análisis
// con problemas, advertencias y sugerencias.
//
// IMPORTANTE: este módulo NO toca Prisma. Es una función pura que recibe
// datos ya cargados — así es 100% testeable sin BD.
//
// El array de resultados se devuelve tipado para que el frontend pueda
// renderizar los avisos directamente en el formulario de factura.
// ============================================================================

import { complete } from './provider.js';
import { buildInvoiceReviewSystem } from './promptBuilder.js';

// ---------------------------------------------------------------------------
// Tipos de entrada
// ---------------------------------------------------------------------------

export interface InvoiceLineReview {
  description: string;
  quantity: number;
  unitPrice: number;
  vatRate: number;
  irpfRate: number;
  surchargeRate?: number;
  discount?: number;
}

export interface InvoiceReviewInput {
  clientName?: string;
  clientTaxId?: string;
  clientTaxRegime: 'NATIONAL' | 'EU_INTRA' | 'NON_EU';
  clientHasSurcharge?: boolean;
  issueDate: string; // ISO date string
  dueDate?: string;
  lines: InvoiceLineReview[];
  subtotalNet: number;
  totalVat: number;
  totalIrpf: number;
  totalGross: number;
  isRectification?: boolean;
  rectificationReason?: string;
  notes?: string;
  tenantTaxCriterion?: 'ACCRUAL' | 'CASH';
  tenantConfiguredIrpfRate?: number;
  accumulatedClientAmountThisYear?: number;
}

// ---------------------------------------------------------------------------
// Tipos de salida
// ---------------------------------------------------------------------------

export type ReviewSeverity = 'ok' | 'warning' | 'error';
export type IssueSeverity = 'info' | 'warning' | 'error';

export interface ReviewIssue {
  code: string;
  severity: IssueSeverity;
  field: string | null;
  message: string;
  suggestion: string;
}

export interface InvoiceReviewResult {
  severity: ReviewSeverity;
  issues: ReviewIssue[];
  summary: string;
  isMock: boolean;
}

// ---------------------------------------------------------------------------
// Revisión estática (sin IA) — reglas deterministas que siempre corren
// ---------------------------------------------------------------------------

function staticReview(input: InvoiceReviewInput): ReviewIssue[] {
  const issues: ReviewIssue[] = [];

  // Fecha de emisión
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const issueDate = new Date(input.issueDate);
  issueDate.setHours(0, 0, 0, 0);

  const diffDays = Math.floor((issueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays > 1) {
    issues.push({
      code: 'DATE_FUTURE',
      severity: 'error',
      field: 'issueDate',
      message: `La fecha de emisión es futura (${diffDays} días en el futuro).`,
      suggestion:
        'Las facturas deben emitirse en la fecha real del servicio o anterior. Corrígela antes de emitir.',
    });
  }
  if (diffDays < -30) {
    issues.push({
      code: 'DATE_TOO_OLD',
      severity: 'warning',
      field: 'issueDate',
      message: `La factura tiene fecha de hace más de 30 días.`,
      suggestion:
        'Comprueba que no debía haberse emitido antes — podría afectar al trimestre fiscal correcto.',
    });
  }

  // NIF del cliente
  if (input.clientTaxId && input.clientTaxRegime === 'NATIONAL') {
    if (!isValidSpanishId(input.clientTaxId)) {
      issues.push({
        code: 'INVALID_CLIENT_NIF',
        severity: 'error',
        field: 'clientTaxId',
        message: `El NIF/CIF del cliente "${input.clientTaxId}" no tiene formato válido.`,
        suggestion:
          'Comprueba el NIF/CIF en el registro de clientes. Un NIF incorrecto puede causar rechazos en la AEAT.',
      });
    }
  }

  // IVA intracomunitario o no-UE
  if (input.clientTaxRegime === 'EU_INTRA' || input.clientTaxRegime === 'NON_EU') {
    const hasNonZeroVat = input.lines.some((l) => l.vatRate > 0);
    if (hasNonZeroVat) {
      issues.push({
        code: 'VAT_SHOULD_BE_ZERO',
        severity: 'error',
        field: 'lines.vatRate',
        message: `Cliente ${input.clientTaxRegime === 'EU_INTRA' ? 'intracomunitario (UE)' : 'de país tercero'}: el IVA debe ser 0%.`,
        suggestion:
          input.clientTaxRegime === 'EU_INTRA'
            ? 'Aplica IVA 0% según Art. 25 LIVA. La operación irá al Modelo 349.'
            : 'Aplica IVA 0% — exportación de servicios fuera de la UE. Sin 349.',
      });
    }
  }

  // IVA 0% para cliente nacional
  if (input.clientTaxRegime === 'NATIONAL') {
    const allZeroVat = input.lines.every((l) => l.vatRate === 0);
    if (allZeroVat && input.totalGross > 0) {
      issues.push({
        code: 'VAT_ZERO_NATIONAL',
        severity: 'warning',
        field: 'lines.vatRate',
        message: 'IVA al 0% para un cliente en España. ¿El servicio está exento de IVA?',
        suggestion:
          'Los servicios exentos incluyen educación, servicios financieros, alquiler de vivienda (Art. 20 LIVA). Si no aplica exención, revisa el tipo.',
      });
    }
  }

  // Importe negativo sin ser rectificativa
  if (input.subtotalNet < 0 && !input.isRectification) {
    issues.push({
      code: 'NEGATIVE_AMOUNT_NOT_RECTIFICATION',
      severity: 'error',
      field: 'subtotalNet',
      message: 'La base imponible es negativa pero esta no es una factura rectificativa.',
      suggestion:
        'Si quieres anular o corregir una factura anterior, usa "Crear rectificativa" desde la factura original.',
    });
  }

  // Rectificativa sin motivo
  if (input.isRectification && !input.rectificationReason) {
    issues.push({
      code: 'RECTIFICATION_NO_REASON',
      severity: 'error',
      field: 'rectificationReason',
      message: 'Las facturas rectificativas requieren un motivo según RD 1619/2012 Art. 15.',
      suggestion:
        'Indica el motivo: error material, descuento posterior, cambio de precio, devolución o insolvencia.',
    });
  }

  // Sin retención IRPF cuando debería haberla
  if (
    input.clientTaxRegime === 'NATIONAL' &&
    input.tenantConfiguredIrpfRate &&
    input.tenantConfiguredIrpfRate > 0 &&
    input.totalIrpf === 0 &&
    input.totalGross > 0
  ) {
    issues.push({
      code: 'MISSING_IRPF_RETENTION',
      severity: 'warning',
      field: 'totalIrpf',
      message: `No se ha aplicado retención IRPF (tienes configurado el ${input.tenantConfiguredIrpfRate}%).`,
      suggestion:
        'Si el cliente es empresa española, normalmente debe aplicarse la retención. Revisa si este cliente está exento.',
    });
  }

  // Descripción de línea muy corta
  const shortDesc = input.lines.filter((l) => l.description.trim().length < 5);
  if (shortDesc.length > 0) {
    issues.push({
      code: 'SHORT_LINE_DESCRIPTION',
      severity: 'warning',
      field: 'lines.description',
      message: `${shortDesc.length} línea(s) con descripción muy corta (menos de 5 caracteres).`,
      suggestion:
        'Las descripciones deben identificar claramente el servicio. Una descripción vaga puede ser problemática en una inspección.',
    });
  }

  // Factura muy grande
  const bigLine = input.lines.find((l) => l.unitPrice * l.quantity > 50000);
  if (bigLine) {
    issues.push({
      code: 'LARGE_AMOUNT_LINE',
      severity: 'info',
      field: 'lines.unitPrice',
      message: `Una línea supera los 50.000 €. Confirma que el importe es correcto.`,
      suggestion:
        'Si el cliente supera 3.005,06 € acumulados en el año, debe declararse en el Modelo 347.',
    });
  }

  // 347 — ya superado
  if (
    input.accumulatedClientAmountThisYear !== undefined &&
    input.accumulatedClientAmountThisYear > 3005.06
  ) {
    issues.push({
      code: 'MODEL_347_THRESHOLD',
      severity: 'info',
      field: null,
      message: `Este cliente ya acumula más de 3.005,06 € este año — aparecerá en el Modelo 347.`,
      suggestion:
        'Gainora lo incluirá automáticamente en el 347 de fin de año. No tienes que hacer nada.',
    });
  }

  // 347 — aproximándose al umbral (>75% del límite)
  if (
    input.accumulatedClientAmountThisYear !== undefined &&
    input.accumulatedClientAmountThisYear > 2253.8 &&
    input.accumulatedClientAmountThisYear <= 3005.06
  ) {
    const remaining = (3005.06 - input.accumulatedClientAmountThisYear).toFixed(2);
    issues.push({
      code: 'MODEL_347_APPROACHING',
      severity: 'info',
      field: null,
      message: `Este cliente acumula ${input.accumulatedClientAmountThisYear.toFixed(2)} € — le quedan ${remaining} € para el umbral del Modelo 347 (3.005,06 €).`,
      suggestion:
        'Si supera el umbral en el año natural, deberás declararlo en el Modelo 347 en febrero. Gainora lo monitoriza automáticamente.',
    });
  }

  // Sin fecha de vencimiento
  if (!input.dueDate) {
    issues.push({
      code: 'NO_DUE_DATE',
      severity: 'info',
      field: 'dueDate',
      message: 'La factura no tiene fecha de vencimiento.',
      suggestion:
        'Añadir una fecha de vencimiento facilita el seguimiento de cobros y las reclamaciones.',
    });
  }

  return issues;
}

// ---------------------------------------------------------------------------
// Validación de NIF/NIE/CIF español
// ---------------------------------------------------------------------------

function isValidSpanishId(id: string): boolean {
  const normalized = id.toUpperCase().trim().replace(/[\s-]/g, '');

  // CIF: letra + 7 dígitos + dígito/letra control
  const cifRegex = /^[ABCDEFGHJKLMNPQRSUVW]\d{7}[0-9A-J]$/;
  if (cifRegex.test(normalized)) return true;

  // NIF: 8 dígitos + letra
  const nifRegex = /^\d{8}[TRWAGMYFPDXBNJZSQVHLCKE]$/;
  if (nifRegex.test(normalized)) {
    const letters = 'TRWAGMYFPDXBNJZSQVHLCKE';
    const num = parseInt(normalized.substring(0, 8));
    return normalized[8] === letters[num % 23];
  }

  // NIE: X/Y/Z + 7 dígitos + letra
  const nieRegex = /^[XYZ]\d{7}[TRWAGMYFPDXBNJZSQVHLCKE]$/;
  if (nieRegex.test(normalized)) {
    const letters = 'TRWAGMYFPDXBNJZSQVHLCKE';
    const prefix = normalized[0] === 'X' ? '0' : normalized[0] === 'Y' ? '1' : '2';
    const num = parseInt(prefix + normalized.substring(1, 8));
    return normalized[8] === letters[num % 23];
  }

  // NIF simplificado para intracomunitarios: ES + NIF
  if (normalized.startsWith('ES')) return isValidSpanishId(normalized.slice(2));

  return false;
}

// ---------------------------------------------------------------------------
// Revisión con IA (enriquece la revisión estática)
// ---------------------------------------------------------------------------

export async function reviewInvoiceWithAI(input: InvoiceReviewInput): Promise<InvoiceReviewResult> {
  const staticIssues = staticReview(input);

  // Si hay errores graves estáticos, los reportamos sin llamar a la IA (ahorra tokens)
  const hasStaticErrors = staticIssues.some((i) => i.severity === 'error');

  const systemPrompt = buildInvoiceReviewSystem();
  const userMessage = JSON.stringify(
    {
      invoice: {
        clientName: input.clientName,
        clientTaxId: input.clientTaxId,
        clientTaxRegime: input.clientTaxRegime,
        clientHasSurcharge: input.clientHasSurcharge ?? false,
        issueDate: input.issueDate,
        dueDate: input.dueDate,
        isRectification: input.isRectification ?? false,
        rectificationReason: input.rectificationReason,
        lines: input.lines,
        totals: {
          subtotalNet: input.subtotalNet,
          totalVat: input.totalVat,
          totalIrpf: input.totalIrpf,
          totalGross: input.totalGross,
        },
        tenantContext: {
          taxCriterion: input.tenantTaxCriterion,
          irpfRate: input.tenantConfiguredIrpfRate,
        },
        accumulatedClientAmountThisYear: input.accumulatedClientAmountThisYear,
      },
      staticIssuesAlreadyDetected: staticIssues.map((i) => i.code),
    },
    null,
    2,
  );

  let aiIssues: ReviewIssue[] = [];
  let isMock = false;

  if (!hasStaticErrors) {
    try {
      const result = await complete({
        systemPrompt,
        messages: [{ role: 'user', content: userMessage }],
        temperature: 0.1,
        maxOutputTokens: 600,
      });

      isMock = result.isMock;

      if (!isMock) {
        const parsed = extractJson<{
          severity: ReviewSeverity;
          issues: ReviewIssue[];
          summary: string;
        }>(result.text);

        if (parsed) {
          // Filtrar duplicados con la revisión estática
          const staticCodes = new Set(staticIssues.map((i) => i.code));
          aiIssues = (parsed.issues ?? []).filter((i) => !staticCodes.has(i.code));
        }
      }
    } catch {
      // Si la IA falla, continuamos con solo la revisión estática
    }
  }

  const allIssues = [...staticIssues, ...aiIssues];
  const topSeverity: ReviewSeverity = allIssues.some((i) => i.severity === 'error')
    ? 'error'
    : allIssues.some((i) => i.severity === 'warning')
      ? 'warning'
      : 'ok';

  const summary =
    allIssues.length === 0
      ? 'Todo parece correcto. Puedes emitir la factura.'
      : topSeverity === 'error'
        ? `Se encontraron ${allIssues.filter((i) => i.severity === 'error').length} error(es) que debes corregir antes de emitir.`
        : `${allIssues.length} aviso(s) — revísalos antes de emitir.`;

  return { severity: topSeverity, issues: allIssues, summary, isMock };
}

function extractJson<T>(text: string): T | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]) as T;
  } catch {
    return null;
  }
}
