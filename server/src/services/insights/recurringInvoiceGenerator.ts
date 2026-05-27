// ============================================================================
// recurringInvoiceGenerator.ts — Genera próximas facturas de contratos recurrentes
// ============================================================================
// Útil para:
//   - Banner "hoy toca emitir 3 facturas" en el dashboard.
//   - Cron job nocturno que cree borradores automáticamente.
//   - Forecasting de cashflow (input del cashflowForecaster).
//
// Reglas:
//   - Soporta frecuencias MONTHLY, QUARTERLY, BIMONTHLY, ANNUAL.
//   - Si el contrato empieza a mitad del periodo, prorratea la primera
//     factura (proporcional a días reales / días del periodo).
//   - Saltea ocurrencias ya emitidas (id idempotente UTC).
//   - Respeta endsAt — no genera después.
//   - El generador NO emite — sólo devuelve borradores que el caller
//     consume/persiste.
// ============================================================================

export type Frequency = 'MONTHLY' | 'BIMONTHLY' | 'QUARTERLY' | 'ANNUAL';

export interface RecurringContract {
  id: string;
  clientId: string;
  clientName: string;
  /** Importe base sin IVA por ocurrencia. */
  amountPerPeriod: number;
  vatRate: number;
  irpfPercent?: number;
  frequency: Frequency;
  /** YYYY-MM-DD inclusivo. */
  startsAt: string;
  /** YYYY-MM-DD inclusivo. Sin valor = indefinido. */
  endsAt?: string;
  /** Descripción del concepto a poner en la línea. */
  description: string;
  /** Si la primera factura prorratea el primer periodo parcial. Default true. */
  prorate?: boolean;
}

export interface GeneratedInvoiceDraft {
  contractId: string;
  /** Identificador idempotente: contractId + occurrence ISO. */
  occurrenceKey: string;
  clientId: string;
  clientName: string;
  /** Fecha de emisión propuesta = primer día del periodo. */
  issueDate: string;
  /** Inicio del periodo cubierto. */
  periodStart: string;
  /** Fin del periodo cubierto (inclusivo). */
  periodEnd: string;
  description: string;
  base: number;
  vat: number;
  irpf: number;
  total: number;
  /** True si esta factura va prorrateada. */
  isProrated: boolean;
}

export interface GenerateOptions {
  /** YYYY-MM-DD desde cuando generar. */
  from: string;
  /** YYYY-MM-DD hasta cuando generar. */
  to: string;
  /** IDs ya emitidos (occurrenceKey) — para evitar duplicados. */
  alreadyIssued?: Set<string>;
}

// ---- helpers --------------------------------------------------------------

function addMonths(iso: string, months: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

function lastDayOfPeriod(start: string, freq: Frequency): string {
  const months = freq === 'MONTHLY' ? 1 : freq === 'BIMONTHLY' ? 2 : freq === 'QUARTERLY' ? 3 : 12;
  const end = addMonths(start, months);
  // Restar 1 día
  const d = new Date(end + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function daysBetween(a: string, b: string): number {
  const aMs = new Date(a + 'T00:00:00Z').getTime();
  const bMs = new Date(b + 'T00:00:00Z').getTime();
  return Math.round((bMs - aMs) / 86_400_000);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function firstDayOfNaturalPeriod(date: string, freq: Frequency): string {
  const d = new Date(date + 'T00:00:00Z');
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth();
  if (freq === 'MONTHLY') {
    return new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
  }
  if (freq === 'BIMONTHLY') {
    // Periodos: ene-feb, mar-abr, may-jun, jul-ago, sep-oct, nov-dic
    const startMonth = Math.floor(month / 2) * 2;
    return new Date(Date.UTC(year, startMonth, 1)).toISOString().slice(0, 10);
  }
  if (freq === 'QUARTERLY') {
    const startMonth = Math.floor(month / 3) * 3;
    return new Date(Date.UTC(year, startMonth, 1)).toISOString().slice(0, 10);
  }
  // ANNUAL
  return new Date(Date.UTC(year, 0, 1)).toISOString().slice(0, 10);
}

// ---- API ------------------------------------------------------------------

export function generateRecurringInvoices(
  contracts: RecurringContract[],
  options: GenerateOptions,
): GeneratedInvoiceDraft[] {
  const out: GeneratedInvoiceDraft[] = [];
  const issued = options.alreadyIssued ?? new Set<string>();

  for (const contract of contracts) {
    // Periodo donde cae startsAt
    let periodStart = firstDayOfNaturalPeriod(contract.startsAt, contract.frequency);
    let isFirstOccurrence = true;

    let safety = 0;
    const maxSafety = 1000;
    while (periodStart <= options.to && safety < maxSafety) {
      const periodEnd = lastDayOfPeriod(periodStart, contract.frequency);

      // Si endsAt: no generar más allá
      if (contract.endsAt && periodStart > contract.endsAt) break;

      // Filtrar por ventana solicitada
      const inWindow = periodEnd >= options.from && periodStart <= options.to;
      if (inWindow) {
        const occurrenceKey = `${contract.id}@${periodStart}`;
        if (!issued.has(occurrenceKey)) {
          // Calcular prorrateo si aplica (primera ocurrencia + start cae después del 1)
          const prorate = contract.prorate ?? true;
          const isProrated = prorate && isFirstOccurrence && contract.startsAt > periodStart;

          let base = contract.amountPerPeriod;
          if (isProrated) {
            const totalDays = daysBetween(periodStart, periodEnd) + 1;
            const realDays = daysBetween(contract.startsAt, periodEnd) + 1;
            base = round2(contract.amountPerPeriod * (realDays / totalDays));
          }

          const vat = round2(base * (contract.vatRate / 100));
          const irpf = round2(base * ((contract.irpfPercent ?? 0) / 100));
          const total = round2(base + vat - irpf);

          out.push({
            contractId: contract.id,
            occurrenceKey,
            clientId: contract.clientId,
            clientName: contract.clientName,
            issueDate: isProrated ? contract.startsAt : periodStart,
            periodStart: isProrated ? contract.startsAt : periodStart,
            periodEnd,
            description: contract.description,
            base,
            vat,
            irpf,
            total,
            isProrated,
          });
        }
      }

      isFirstOccurrence = false;
      // Avanzar al siguiente periodo
      const months =
        contract.frequency === 'MONTHLY'
          ? 1
          : contract.frequency === 'BIMONTHLY'
            ? 2
            : contract.frequency === 'QUARTERLY'
              ? 3
              : 12;
      periodStart = addMonths(periodStart, months);
      safety++;
    }
  }

  return out.sort((a, b) => a.issueDate.localeCompare(b.issueDate));
}
