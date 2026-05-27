// ============================================================================
// taxYearComparator.ts — Compara dos años fiscales para detectar drift
// ============================================================================
// Útil al cerrar el año fiscal: el asesor o el autónomo quiere saber "qué ha
// cambiado vs el año pasado" en facturación, gastos, IVA repercutido,
// soportado, etc. Si la diferencia es muy grande la AEAT lo puede mirar con
// lupa — alertamos.
// ============================================================================

export interface AnnualTaxSnapshot {
  year: number;
  totalRevenue: number;
  totalDeductibleExpenses: number;
  totalVatCharged: number; // IVA repercutido
  totalVatPaid: number; // IVA soportado
  totalIrpfWithheld: number;
  numInvoices: number;
  numClients: number;
}

export interface TaxYearDiff {
  year: number;
  previousYear: number;
  revenue: { current: number; previous: number; deltaAbs: number; deltaPct: number };
  expenses: { current: number; previous: number; deltaAbs: number; deltaPct: number };
  vatNet: { current: number; previous: number; deltaAbs: number; deltaPct: number };
  irpf: { current: number; previous: number; deltaAbs: number; deltaPct: number };
  netIncome: { current: number; previous: number; deltaAbs: number; deltaPct: number };
  invoicesGrowth: number;
  clientsGrowth: number;
  /** Banderas de "drift sospechoso" para revisar antes de presentar. */
  flags: Array<{ code: string; severity: 'info' | 'warning' | 'danger'; message: string }>;
}

function pct(curr: number, prev: number): number {
  if (prev === 0) return curr > 0 ? Infinity : 0;
  return Math.round(((curr - prev) / prev) * 10000) / 100;
}

function diff(curr: number, prev: number) {
  return {
    current: round2(curr),
    previous: round2(prev),
    deltaAbs: round2(curr - prev),
    deltaPct: pct(curr, prev),
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function compareTaxYears(
  current: AnnualTaxSnapshot,
  previous: AnnualTaxSnapshot,
): TaxYearDiff {
  const revenueDiff = diff(current.totalRevenue, previous.totalRevenue);
  const expensesDiff = diff(current.totalDeductibleExpenses, previous.totalDeductibleExpenses);
  const vatNet = diff(
    current.totalVatCharged - current.totalVatPaid,
    previous.totalVatCharged - previous.totalVatPaid,
  );
  const irpf = diff(current.totalIrpfWithheld, previous.totalIrpfWithheld);
  const netIncome = diff(
    current.totalRevenue - current.totalDeductibleExpenses,
    previous.totalRevenue - previous.totalDeductibleExpenses,
  );

  const flags: TaxYearDiff['flags'] = [];

  // Reducir ingresos drásticamente
  if (revenueDiff.deltaPct <= -30) {
    flags.push({
      code: 'REVENUE_DROP',
      severity: 'danger',
      message: `Ingresos bajaron ${Math.abs(revenueDiff.deltaPct)}% vs ${previous.year}. Justifica con contratos perdidos o crisis para evitar inspección.`,
    });
  }

  // Aumentar gastos drásticamente
  if (expensesDiff.deltaPct >= 50) {
    flags.push({
      code: 'EXPENSES_SPIKE',
      severity: 'warning',
      message: `Gastos deducibles subieron ${expensesDiff.deltaPct}%. Asegúrate de tener factura por cada concepto — la AEAT compara con el sector.`,
    });
  }

  // IVA negativo creciente
  if (vatNet.current < 0 && vatNet.previous < 0 && vatNet.deltaAbs < -500) {
    flags.push({
      code: 'VAT_REFUND_GROWING',
      severity: 'warning',
      message: `Saldo IVA a tu favor creció ${Math.abs(vatNet.deltaAbs)}€. Es habitual en negocios de inversión pero llama la atención de la AEAT.`,
    });
  }

  // Cero IRPF cuando antes había
  if (previous.totalIrpfWithheld > 0 && current.totalIrpfWithheld === 0) {
    flags.push({
      code: 'IRPF_DISAPPEARED',
      severity: 'info',
      message:
        'Este año no tienes retenciones IRPF (antes sí). ¿Has dejado de facturar a empresas/profesionales?',
    });
  }

  // Pocas facturas pero ingresos similares = facturas grandes (alta concentración)
  if (current.numInvoices < previous.numInvoices * 0.5 && revenueDiff.deltaPct > -20) {
    flags.push({
      code: 'CLIENT_CONCENTRATION',
      severity: 'info',
      message:
        'Has facturado lo mismo con menos facturas (clientes más grandes). Cuidado con depender de uno solo.',
    });
  }

  return {
    year: current.year,
    previousYear: previous.year,
    revenue: revenueDiff,
    expenses: expensesDiff,
    vatNet,
    irpf,
    netIncome,
    invoicesGrowth: current.numInvoices - previous.numInvoices,
    clientsGrowth: current.numClients - previous.numClients,
    flags,
  };
}
