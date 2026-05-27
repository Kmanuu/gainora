// ============================================================================
// projectProfitability.ts — Rentabilidad real de un proyecto
// ============================================================================
// Calcula la rentabilidad de un proyecto considerando:
//   - Ingresos facturados al cliente por el proyecto
//   - Coste interno (horas × coste/h interno, NO el ratio que cobras)
//   - Gastos directos imputados al proyecto (subcontratas, materiales)
//
// Devuelve margen absoluto, margen %, ROI horas, alertas si pierde dinero.
// ============================================================================

export interface ProjectInvoiceLine {
  amount: number; // base imponible cobrada (sin IVA)
  date: string;
}

export interface ProjectTimeEntry {
  minutes: number;
  internalCostPerHour: number; // qué te cuesta a TI esa hora (tu coste laboral)
}

export interface ProjectDirectExpense {
  description: string;
  amount: number; // sin IVA
  date: string;
}

export interface ProjectProfitabilityInput {
  projectId: string;
  projectName: string;
  clientName: string;
  invoices: ProjectInvoiceLine[];
  timeEntries: ProjectTimeEntry[];
  directExpenses: ProjectDirectExpense[];
  /** Para proyectos a presupuesto cerrado: horas estimadas. */
  budgetedHours?: number;
}

export interface ProfitabilityResult {
  projectId: string;
  projectName: string;
  clientName: string;
  revenue: number;
  laborCost: number;
  directExpensesCost: number;
  totalCost: number;
  profit: number;
  marginPercent: number;
  hoursActual: number;
  hoursBudgeted?: number;
  hoursOverrun?: number;
  effectiveHourlyRate: number;
  /** Mensaje resumido humano. */
  status: 'PROFITABLE' | 'BREAK_EVEN' | 'LOSS' | 'NO_DATA';
  alerts: string[];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function computeProjectProfitability(input: ProjectProfitabilityInput): ProfitabilityResult {
  const revenue = round2(input.invoices.reduce((a, i) => a + i.amount, 0));
  const totalMinutes = input.timeEntries.reduce((a, e) => a + e.minutes, 0);
  const hoursActual = round1(totalMinutes / 60);
  const laborCost = round2(
    input.timeEntries.reduce((a, e) => a + (e.minutes / 60) * e.internalCostPerHour, 0),
  );
  const directExpensesCost = round2(input.directExpenses.reduce((a, e) => a + e.amount, 0));
  const totalCost = round2(laborCost + directExpensesCost);
  const profit = round2(revenue - totalCost);
  const marginPercent = revenue > 0 ? round1((profit / revenue) * 100) : 0;
  const effectiveHourlyRate = hoursActual > 0 ? round2(revenue / hoursActual) : 0;

  let status: ProfitabilityResult['status'];
  if (revenue === 0 && totalCost === 0) status = 'NO_DATA';
  else if (profit > revenue * 0.05) status = 'PROFITABLE';
  else if (profit >= 0) status = 'BREAK_EVEN';
  else status = 'LOSS';

  const alerts: string[] = [];

  if (status === 'LOSS') {
    alerts.push(`Pérdida de ${Math.abs(profit).toFixed(2)}€. Renegocia el alcance o el precio.`);
  } else if (status === 'BREAK_EVEN') {
    alerts.push('Margen muy ajustado — apenas cubre costes.');
  }

  if (input.budgetedHours !== undefined) {
    const overrun = round1(hoursActual - input.budgetedHours);
    if (overrun > 0) {
      alerts.push(
        `Sobrepasado el presupuesto en ${overrun}h (presupuesto: ${input.budgetedHours}h).`,
      );
    }
  }

  if (hoursActual > 0 && effectiveHourlyRate < (laborCost / hoursActual) * 1.2) {
    alerts.push('El ratio efectivo está cerca o por debajo del coste laboral. Sube tarifa.');
  }

  return {
    projectId: input.projectId,
    projectName: input.projectName,
    clientName: input.clientName,
    revenue,
    laborCost,
    directExpensesCost,
    totalCost,
    profit,
    marginPercent,
    hoursActual,
    hoursBudgeted: input.budgetedHours,
    hoursOverrun:
      input.budgetedHours !== undefined
        ? round1(Math.max(0, hoursActual - input.budgetedHours))
        : undefined,
    effectiveHourlyRate,
    status,
    alerts,
  };
}
