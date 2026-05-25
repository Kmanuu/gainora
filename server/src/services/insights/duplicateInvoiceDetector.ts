// ============================================================================
// duplicateInvoiceDetector.ts — Detección de facturas emitidas duplicadas
// ============================================================================
// PLAN_DISENO_FRONT B1 — Marcus M15. Similar a duplicate-suspicion de
// gastos, pero para facturas EMITIDAS. Si emites dos veces la misma
// factura al mismo cliente con el mismo importe en menos de 7 días,
// probablemente es duplicado.
// ============================================================================

export interface InvoiceForDup {
  id: string;
  invoiceLabel: string;
  clientId: string;
  clientName: string;
  netAmount: number;
  totalAmount: number;
  issueDate: string; // ISO YYYY-MM-DD
  status: 'DRAFT' | 'ISSUED' | 'PAID' | 'VOIDED';
}

export interface DuplicateSuspicion {
  invoice1: InvoiceForDup;
  invoice2: InvoiceForDup;
  /** Confianza 0-100 */
  confidence: number;
  reasons: string[];
}

const DAYS_WINDOW = 7;
const AMOUNT_TOLERANCE_EUR = 0.01;

function daysBetween(a: string, b: string): number {
  return Math.abs((new Date(a).getTime() - new Date(b).getTime()) / (1000 * 60 * 60 * 24));
}

/**
 * Detecta facturas potencialmente duplicadas. Recibe lista de facturas
 * (ya ISSUED o PAID — no DRAFT, no VOIDED) y devuelve pares sospechosos.
 */
export function detectDuplicateInvoices(invoices: InvoiceForDup[]): DuplicateSuspicion[] {
  const sorted = [...invoices]
    .filter((i) => i.status === 'ISSUED' || i.status === 'PAID')
    .sort((a, b) => a.issueDate.localeCompare(b.issueDate));

  const suspicions: DuplicateSuspicion[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i]!;
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j]!;
      const days = daysBetween(a.issueDate, b.issueDate);
      if (days > DAYS_WINDOW) break;

      // Mismo cliente
      if (a.clientId !== b.clientId) continue;

      let confidence = 0;
      const reasons: string[] = [];

      // Mismo importe neto
      if (Math.abs(a.netAmount - b.netAmount) < AMOUNT_TOLERANCE_EUR) {
        confidence += 50;
        reasons.push('Mismo importe neto');
      } else {
        continue; // si importe distinto, no sospechamos
      }

      // Misma fecha exacta → +30
      if (a.issueDate === b.issueDate) {
        confidence += 30;
        reasons.push('Misma fecha de emisión');
      } else {
        confidence += Math.round(Math.max(0, 30 - days * 4));
        reasons.push(`${Math.round(days)} días entre ambas`);
      }

      // Mismo total con IVA → +15
      if (Math.abs(a.totalAmount - b.totalAmount) < AMOUNT_TOLERANCE_EUR) {
        confidence += 15;
        reasons.push('Mismo total con IVA');
      }

      // Solo reportar si confianza >= 60
      if (confidence >= 60) {
        suspicions.push({
          invoice1: a,
          invoice2: b,
          confidence: Math.min(100, confidence),
          reasons,
        });
      }
    }
  }

  return suspicions.sort((a, b) => b.confidence - a.confidence);
}

/**
 * Helper para alerta humana al usuario.
 */
export function buildDuplicateAlertMessage(susp: DuplicateSuspicion): string {
  return `Las facturas ${susp.invoice1.invoiceLabel} y ${susp.invoice2.invoiceLabel} parecen duplicadas (${susp.confidence}% confianza): mismo cliente "${susp.invoice1.clientName}" + ${susp.reasons.join(' + ')}. Revísalas — si una sobra, anúlala con factura rectificativa.`;
}
