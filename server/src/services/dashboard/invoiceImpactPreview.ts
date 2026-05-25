// ============================================================================
// invoiceImpactPreview.ts — Cómputo continuo del impacto fiscal en vivo
// ============================================================================
// PLAN_UNICIDAD Ola U6.2 — mientras escribes una factura nueva, un widget
// muestra: "esta factura sube tu 303 a 1.250€ (+250)", "tu 130 baja 75€",
// "tu margen anual sube 0,3%". Cero sorpresas al cerrar.
//
// Función pura: recibe estado fiscal actual + factura propuesta → diff.
// NO necesita guardar nada — solo previsualiza.
// ============================================================================

export interface InvoiceProposal {
  /** Importe sin IVA */
  netAmount: number;
  /** Tipo IVA aplicado (0, 4, 10, 21) */
  vatRate: number;
  /** % retención IRPF aplicado (0 = sin retención) */
  irpfRate: number;
  /** % recargo de equivalencia si aplica */
  surchargeRate: number;
  /** Trimestre al que se imputará (1-4) — derivado de issueDate */
  quarter: 1 | 2 | 3 | 4;
  /** Año fiscal */
  year: number;
}

export interface CurrentFiscalState {
  /** Saldo 303 del Q actual ANTES de esta factura */
  current303AmountQ: number;
  /** Saldo 130 acumulado del año ANTES de esta factura */
  current130AmountYTD: number;
  /** Ingreso bruto del año ANTES de esta factura */
  currentYearGrossIncome: number;
  /** Gastos deducibles del año */
  currentYearDeductibleExpenses: number;
}

export interface InvoiceImpact {
  /** Diferencia en 303 del Q (positivo = más a pagar) */
  delta303Q: number;
  /** Diferencia en 130 anual */
  delta130YTD: number;
  /** Nuevo % margen anual proyectado */
  newMarginPctYTD: number;
  /** Diferencia de margen (puntos porcentuales) */
  marginDeltaPct: number;
  /** Saldo 303 después de aplicar */
  new303AmountQ: number;
  /** Saldo 130 después de aplicar */
  new130AmountYTD: number;
  /** Mensajes humanos cortos para mostrar al lado de cada campo */
  humanMessages: string[];
  /** Banda semafórica del impacto global */
  band: 'verde' | 'ámbar' | 'rojo';
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Calcula el impacto fiscal de añadir una factura.
 *
 * Fórmulas básicas:
 * - IVA repercutido = netAmount * vatRate/100 → suma al 303
 * - Recargo = netAmount * surchargeRate/100 → también al 303
 * - IRPF retenido = netAmount * irpfRate/100 → SE RESTA al usuario en el 130
 *   (lo retiene el cliente, así el autónomo paga MENOS pago fraccionado)
 * - Ingreso neto suma al margen
 */
export function previewInvoiceImpact(
  current: CurrentFiscalState,
  proposal: InvoiceProposal,
): InvoiceImpact {
  const ivaRepercutido = proposal.netAmount * (proposal.vatRate / 100);
  const recargo = proposal.netAmount * (proposal.surchargeRate / 100);
  const irpfRetenido = proposal.netAmount * (proposal.irpfRate / 100);

  // Impacto en 303: IVA + recargo a pagar más
  const delta303Q = round2(ivaRepercutido + recargo);

  // Impacto en 130: 20% del beneficio neto YTD, menos retenciones.
  // Aproximación: el delta del 130 es 20% del netAmount, menos
  // la retención IRPF (que ya pagó tu cliente).
  // Cierre fiscal calcula más detallado; aquí damos pre-aprox.
  const delta130Approx = round2(proposal.netAmount * 0.2 - irpfRetenido);

  const new303AmountQ = round2(current.current303AmountQ + delta303Q);
  const new130AmountYTD = round2(current.current130AmountYTD + delta130Approx);

  // Margen anual proyectado
  const newGross = current.currentYearGrossIncome + proposal.netAmount;
  const margin =
    newGross > 0 ? ((newGross - current.currentYearDeductibleExpenses) / newGross) * 100 : 0;
  const oldMargin =
    current.currentYearGrossIncome > 0
      ? ((current.currentYearGrossIncome - current.currentYearDeductibleExpenses) /
          current.currentYearGrossIncome) *
        100
      : 0;
  const marginDeltaPct = round2(margin - oldMargin);

  const humanMessages: string[] = [];
  if (delta303Q > 0) {
    humanMessages.push(
      `Esta factura aporta ${delta303Q.toFixed(2)}€ al IVA del Q${proposal.quarter}.`,
    );
  }
  if (irpfRetenido > 0) {
    humanMessages.push(
      `Tu cliente te retendrá ${irpfRetenido.toFixed(2)}€ — saldrás pagando menos en el 130.`,
    );
  }
  if (marginDeltaPct !== 0) {
    humanMessages.push(
      `Tu margen anual ${marginDeltaPct > 0 ? 'sube' : 'baja'} ${Math.abs(marginDeltaPct).toFixed(1)} puntos.`,
    );
  }

  // Band: si el delta303 es muy grande sin reservas → ámbar, etc.
  const band: 'verde' | 'ámbar' | 'rojo' = delta303Q > 2000 ? 'ámbar' : 'verde';

  return {
    delta303Q,
    delta130YTD: delta130Approx,
    newMarginPctYTD: round2(margin),
    marginDeltaPct,
    new303AmountQ,
    new130AmountYTD,
    humanMessages,
    band,
  };
}
