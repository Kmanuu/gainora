// ============================================================================
// timeTrackingSummary.ts — Resumen de horas trackeadas por proyecto/cliente
// ============================================================================
// Toma todas las entradas de tiempo del usuario y agrega por:
//   - Cliente: cuántas horas y a qué ratio
//   - Proyecto: horas + estado vs presupuesto
//   - Tipo de tarea: development, meetings, admin, etc.
//
// Util para reporte semanal/mensual y para sincronización fiscal.
// ============================================================================

export interface TimeEntry {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  clientId: string;
  clientName: string;
  projectId: string;
  projectName: string;
  /** Tipo de tarea libre ('dev', 'reunión', 'admin', etc). */
  taskType: string;
  /** Minutos trabajados (positivo). */
  minutes: number;
  /** Ratio €/hora aplicado (puede variar por proyecto). */
  hourlyRate: number;
  billable: boolean;
}

export interface ClientSummary {
  clientId: string;
  clientName: string;
  totalHours: number;
  billableHours: number;
  nonBillableHours: number;
  totalAmount: number;
  averageRate: number;
  entryCount: number;
}

export interface ProjectSummary {
  projectId: string;
  projectName: string;
  clientName: string;
  totalHours: number;
  totalAmount: number;
  /** % de horas dedicadas a este proyecto sobre total. */
  hoursShare: number;
  /** Días con al menos 1 entrada. */
  activeDays: number;
}

export interface TaskTypeSummary {
  taskType: string;
  totalHours: number;
  hoursShare: number;
  entryCount: number;
}

export interface TimeTrackingResult {
  totalHours: number;
  totalAmount: number;
  averageRate: number;
  billablePercent: number;
  byClient: ClientSummary[];
  byProject: ProjectSummary[];
  byTaskType: TaskTypeSummary[];
}

// ---- helpers --------------------------------------------------------------

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

// ---- API ------------------------------------------------------------------

export function summarizeTimeEntries(
  entries: TimeEntry[],
  options: { from?: string; to?: string } = {},
): TimeTrackingResult {
  const filtered = entries.filter((e) => {
    if (options.from && e.date < options.from) return false;
    if (options.to && e.date > options.to) return false;
    return true;
  });

  const totalMin = filtered.reduce((a, e) => a + e.minutes, 0);
  const totalHours = round1(totalMin / 60);
  const billableMin = filtered.filter((e) => e.billable).reduce((a, e) => a + e.minutes, 0);
  const totalAmount = round2(
    filtered.filter((e) => e.billable).reduce((a, e) => a + (e.minutes / 60) * e.hourlyRate, 0),
  );
  const averageRate = billableMin > 0 ? round2(totalAmount / (billableMin / 60)) : 0;
  const billablePercent = totalMin > 0 ? round1((billableMin / totalMin) * 100) : 0;

  // Agrupar por cliente
  const clientMap = new Map<string, ClientSummary>();
  for (const e of filtered) {
    const c = clientMap.get(e.clientId) ?? {
      clientId: e.clientId,
      clientName: e.clientName,
      totalHours: 0,
      billableHours: 0,
      nonBillableHours: 0,
      totalAmount: 0,
      averageRate: 0,
      entryCount: 0,
    };
    const hours = e.minutes / 60;
    c.totalHours += hours;
    if (e.billable) {
      c.billableHours += hours;
      c.totalAmount += hours * e.hourlyRate;
    } else {
      c.nonBillableHours += hours;
    }
    c.entryCount += 1;
    clientMap.set(e.clientId, c);
  }
  const byClient: ClientSummary[] = [...clientMap.values()]
    .map((c) => ({
      ...c,
      totalHours: round1(c.totalHours),
      billableHours: round1(c.billableHours),
      nonBillableHours: round1(c.nonBillableHours),
      totalAmount: round2(c.totalAmount),
      averageRate: c.billableHours > 0 ? round2(c.totalAmount / c.billableHours) : 0,
    }))
    .sort((a, b) => b.totalHours - a.totalHours);

  // Agrupar por proyecto
  const projectMap = new Map<string, ProjectSummary & { _days: Set<string> }>();
  for (const e of filtered) {
    const p = projectMap.get(e.projectId) ?? {
      projectId: e.projectId,
      projectName: e.projectName,
      clientName: e.clientName,
      totalHours: 0,
      totalAmount: 0,
      hoursShare: 0,
      activeDays: 0,
      _days: new Set<string>(),
    };
    const hours = e.minutes / 60;
    p.totalHours += hours;
    if (e.billable) p.totalAmount += hours * e.hourlyRate;
    p._days.add(e.date);
    projectMap.set(e.projectId, p);
  }
  const byProject: ProjectSummary[] = [...projectMap.values()]
    .map((p) => ({
      projectId: p.projectId,
      projectName: p.projectName,
      clientName: p.clientName,
      totalHours: round1(p.totalHours),
      totalAmount: round2(p.totalAmount),
      hoursShare: totalHours > 0 ? round1((p.totalHours / totalHours) * 100) : 0,
      activeDays: p._days.size,
    }))
    .sort((a, b) => b.totalHours - a.totalHours);

  // Agrupar por tipo
  const typeMap = new Map<string, { hours: number; entries: number }>();
  for (const e of filtered) {
    const t = typeMap.get(e.taskType) ?? { hours: 0, entries: 0 };
    t.hours += e.minutes / 60;
    t.entries += 1;
    typeMap.set(e.taskType, t);
  }
  const byTaskType: TaskTypeSummary[] = [...typeMap.entries()]
    .map(([taskType, v]) => ({
      taskType,
      totalHours: round1(v.hours),
      hoursShare: totalHours > 0 ? round1((v.hours / totalHours) * 100) : 0,
      entryCount: v.entries,
    }))
    .sort((a, b) => b.totalHours - a.totalHours);

  return {
    totalHours,
    totalAmount,
    averageRate,
    billablePercent,
    byClient,
    byProject,
    byTaskType,
  };
}
