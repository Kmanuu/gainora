// ============================================================================
// contableAnomalies.ts — Detección de anomalías contables proactiva
// ============================================================================
// PLAN_UNICIDAD Ola U1.3 — Marcus: "este modulo es lo que vuelve a la app
// adictiva. El usuario abre Gainora porque le ha detectado algo".
//
// Función PURA: recibe histórico de transacciones (facturas + gastos) y
// detecta cosas raras. NO necesita ML — Z-score sobre media móvil basta.
//
// 8 reglas activas. Cada una con damping para no spamear (output incluye
// dedupKey para que el caller las publique solo una vez).
// ============================================================================

export type AnomalyKind =
  | 'income-drop'
  | 'income-spike'
  | 'expense-spike'
  | 'new-vendor-high-amount'
  | 'late-night-invoice'
  | 'duplicate-suspicion'
  | 'frequency-change-client'
  | 'category-outlier';

export interface Transaction {
  id: string;
  kind: 'INCOME' | 'EXPENSE';
  amount: number;
  date: string; // ISO YYYY-MM-DD
  partyId?: string;
  partyName?: string;
  category?: string;
  /** Hora ISO del registro original — para regla late-night */
  createdAtIso?: string;
}

export interface Anomaly {
  kind: AnomalyKind;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  body: string;
  /** Clave estable para deduplicación del caller */
  dedupKey: string;
  /** Datos auxiliares para frontend */
  metadata: Record<string, unknown>;
}

export interface AnomaliesInput {
  /** Histórico ordenado por fecha asc, mínimo 30 días */
  transactions: Transaction[];
  /** Fecha de referencia para los cálculos (default hoy) */
  referenceDate?: Date;
}

// ---------------------------------------------------------------------------
// Helpers estadísticos
// ---------------------------------------------------------------------------

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((s, x) => s + x, 0) / arr.length;
}

function stddev(arr: number[]): number {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  const variance = arr.reduce((s, x) => s + (x - m) ** 2, 0) / arr.length;
  return Math.sqrt(variance);
}

function zScore(value: number, samples: number[]): number {
  const m = mean(samples);
  const s = stddev(samples);
  if (s === 0) return 0;
  return (value - m) / s;
}

function ymPrefix(iso: string): string {
  return iso.slice(0, 7);
}

function groupByMonth(txs: Transaction[], kind: 'INCOME' | 'EXPENSE'): Map<string, number> {
  const out = new Map<string, number>();
  for (const t of txs) {
    if (t.kind !== kind) continue;
    const key = ymPrefix(t.date);
    out.set(key, (out.get(key) ?? 0) + t.amount);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Reglas
// ---------------------------------------------------------------------------

function detectIncomeDrop(input: AnomaliesInput): Anomaly[] {
  const monthly = Array.from(groupByMonth(input.transactions, 'INCOME').entries())
    .sort()
    .map(([m, v]) => ({ month: m, amount: v }));
  if (monthly.length < 4) return [];
  const last = monthly[monthly.length - 1]!;
  const past = monthly.slice(0, -1).map((m) => m.amount);
  const z = zScore(last.amount, past);
  if (z < -1.5) {
    const m = mean(past);
    const dropPct = m > 0 ? ((m - last.amount) / m) * 100 : 0;
    return [
      {
        kind: 'income-drop',
        severity: dropPct > 50 ? 'warning' : 'info',
        title: `Mes flojo en facturación`,
        body: `En ${last.month} has facturado ${last.amount.toFixed(0)}€. Tu media de los meses anteriores es ${m.toFixed(0)}€ (${dropPct.toFixed(0)}% por debajo). ¿Vacaciones, cambio de cliente, algo más?`,
        dedupKey: `income-drop:${last.month}`,
        metadata: { month: last.month, current: last.amount, average: m, dropPct },
      },
    ];
  }
  return [];
}

function detectIncomeSpike(input: AnomaliesInput): Anomaly[] {
  const monthly = Array.from(groupByMonth(input.transactions, 'INCOME').entries())
    .sort()
    .map(([m, v]) => ({ month: m, amount: v }));
  if (monthly.length < 4) return [];
  const last = monthly[monthly.length - 1]!;
  const past = monthly.slice(0, -1).map((m) => m.amount);
  const z = zScore(last.amount, past);
  if (z > 2) {
    const m = mean(past);
    return [
      {
        kind: 'income-spike',
        severity: 'info',
        title: 'Mes excepcional de facturación',
        body: `En ${last.month} has facturado ${last.amount.toFixed(0)}€ — un ${(((last.amount - m) / m) * 100).toFixed(0)}% más que tu media. Buena noticia: separa ya el % para Hacienda antes de gastarlo.`,
        dedupKey: `income-spike:${last.month}`,
        metadata: { month: last.month, current: last.amount, average: m },
      },
    ];
  }
  return [];
}

function detectExpenseSpike(input: AnomaliesInput): Anomaly[] {
  const monthly = Array.from(groupByMonth(input.transactions, 'EXPENSE').entries())
    .sort()
    .map(([m, v]) => ({ month: m, amount: v }));
  if (monthly.length < 4) return [];
  const last = monthly[monthly.length - 1]!;
  const past = monthly.slice(0, -1).map((m) => m.amount);
  const z = zScore(last.amount, past);
  if (z > 2) {
    const m = mean(past);
    return [
      {
        kind: 'expense-spike',
        severity: 'warning',
        title: 'Gastos del mes muy altos',
        body: `En ${last.month} has registrado ${last.amount.toFixed(0)}€ en gastos. Tu media histórica es ${m.toFixed(0)}€. Revisa que estén bien categorizados y NO incluyan personales que no deduces.`,
        dedupKey: `expense-spike:${last.month}`,
        metadata: { month: last.month, current: last.amount, average: m },
      },
    ];
  }
  return [];
}

function detectNewVendorHighAmount(input: AnomaliesInput): Anomaly[] {
  const expenses = input.transactions.filter((t) => t.kind === 'EXPENSE');
  const vendorHistory = new Map<string, Transaction[]>();
  for (const e of expenses) {
    if (!e.partyId) continue;
    if (!vendorHistory.has(e.partyId)) vendorHistory.set(e.partyId, []);
    vendorHistory.get(e.partyId)!.push(e);
  }
  const out: Anomaly[] = [];
  for (const [pid, txs] of vendorHistory) {
    if (txs.length !== 1) continue;
    const t = txs[0]!;
    if (t.amount > 2000) {
      out.push({
        kind: 'new-vendor-high-amount',
        severity: 'warning',
        title: 'Gasto alto a proveedor nuevo',
        body: `Has registrado ${t.amount.toFixed(0)}€ a "${t.partyName ?? pid}" — proveedor nuevo. Confirma que la factura es correcta y guárdala como justificante de la deducción.`,
        dedupKey: `new-vendor:${pid}:${t.id}`,
        metadata: { partyId: pid, amount: t.amount, partyName: t.partyName },
      });
    }
  }
  return out;
}

function detectLateNightInvoice(input: AnomaliesInput): Anomaly[] {
  const out: Anomaly[] = [];
  for (const t of input.transactions) {
    if (t.kind !== 'INCOME') continue;
    if (!t.createdAtIso) continue;
    const hour = new Date(t.createdAtIso).getUTCHours();
    if (hour >= 23 || hour < 5) {
      out.push({
        kind: 'late-night-invoice',
        severity: 'info',
        title: 'Factura emitida en horario poco habitual',
        body: `La factura ${t.id} la emitiste a las ${hour}:00. Si fue intencional, perfecto. Si fue un descuido (lote masivo de fin de mes), considera emitirlas con la fecha real de prestación del servicio.`,
        dedupKey: `late-night:${t.id}`,
        metadata: { invoiceId: t.id, hour },
      });
    }
  }
  return out;
}

function detectDuplicateSuspicion(input: AnomaliesInput): Anomaly[] {
  // Misma cantidad + mismo proveedor + dentro de 7 días = posible duplicado
  const sortedExp = input.transactions
    .filter((t) => t.kind === 'EXPENSE' && t.partyId)
    .sort((a, b) => a.date.localeCompare(b.date));

  const out: Anomaly[] = [];
  for (let i = 0; i < sortedExp.length; i++) {
    const a = sortedExp[i]!;
    for (let j = i + 1; j < sortedExp.length; j++) {
      const b = sortedExp[j]!;
      const days = Math.abs(
        (new Date(b.date).getTime() - new Date(a.date).getTime()) / (1000 * 60 * 60 * 24),
      );
      if (days > 7) break;
      if (a.partyId === b.partyId && Math.abs(a.amount - b.amount) < 0.01) {
        out.push({
          kind: 'duplicate-suspicion',
          severity: 'warning',
          title: 'Posible gasto duplicado',
          body: `${a.amount.toFixed(2)}€ a "${a.partyName ?? a.partyId}" registrado dos veces en menos de 7 días (${a.date} y ${b.date}). Si es legítimo (compra mensual), ignóralo. Si es duplicado, elimina uno.`,
          dedupKey: `dup:${a.id}-${b.id}`,
          metadata: { tx1: a.id, tx2: b.id, amount: a.amount, partyId: a.partyId },
        });
      }
    }
  }
  return out;
}

function detectFrequencyChangeClient(input: AnomaliesInput): Anomaly[] {
  // Cliente que facturaba mensualmente y deja de facturar
  const income = input.transactions.filter((t) => t.kind === 'INCOME' && t.partyId);
  const byClient = new Map<string, Transaction[]>();
  for (const t of income) {
    if (!byClient.has(t.partyId!)) byClient.set(t.partyId!, []);
    byClient.get(t.partyId!)!.push(t);
  }
  const out: Anomaly[] = [];
  const now = input.referenceDate ?? new Date();
  for (const [cid, txs] of byClient) {
    if (txs.length < 3) continue;
    txs.sort((a, b) => a.date.localeCompare(b.date));
    const last = new Date(txs[txs.length - 1]!.date);
    const daysSince = (now.getTime() - last.getTime()) / (1000 * 60 * 60 * 24);
    if (daysSince > 60 && daysSince < 180) {
      out.push({
        kind: 'frequency-change-client',
        severity: 'info',
        title: 'Cliente recurrente no factura últimamente',
        body: `Tu cliente "${txs[0]!.partyName ?? cid}" llevaba facturando con regularidad y no aparece desde hace ${Math.floor(daysSince)} días. ¿Pausa, cambio o algo más?`,
        dedupKey: `client-silence:${cid}`,
        metadata: { clientId: cid, daysSinceLastInvoice: Math.floor(daysSince) },
      });
    }
  }
  return out;
}

function detectCategoryOutlier(input: AnomaliesInput): Anomaly[] {
  // Gasto cuya categoría es distinta a la habitual del mismo proveedor
  const byVendor = new Map<string, Transaction[]>();
  for (const t of input.transactions.filter((t) => t.kind === 'EXPENSE' && t.partyId)) {
    if (!byVendor.has(t.partyId!)) byVendor.set(t.partyId!, []);
    byVendor.get(t.partyId!)!.push(t);
  }
  const out: Anomaly[] = [];
  for (const [pid, txs] of byVendor) {
    if (txs.length < 3) continue;
    const cats = txs.map((t) => t.category).filter(Boolean) as string[];
    if (cats.length < 2) continue;
    const lastCat = cats[cats.length - 1]!;
    const restMode = mode(cats.slice(0, -1));
    if (restMode && lastCat !== restMode) {
      const lastTx = txs[txs.length - 1]!;
      out.push({
        kind: 'category-outlier',
        severity: 'info',
        title: 'Categoría poco habitual para este proveedor',
        body: `Has categorizado el gasto de "${lastTx.partyName ?? pid}" como "${lastCat}", pero normalmente lo registras como "${restMode}". Si es correcto, ignóralo. Si fue error, corrígelo.`,
        dedupKey: `cat-outlier:${lastTx.id}`,
        metadata: { txId: lastTx.id, partyId: pid, lastCat, usualCat: restMode },
      });
    }
  }
  return out;
}

function mode(arr: string[]): string | null {
  if (arr.length === 0) return null;
  const counts = new Map<string, number>();
  for (const v of arr) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best = arr[0]!;
  let bestCount = 0;
  for (const [k, c] of counts) {
    if (c > bestCount) {
      best = k;
      bestCount = c;
    }
  }
  return best;
}

const ALL_RULES = [
  detectIncomeDrop,
  detectIncomeSpike,
  detectExpenseSpike,
  detectNewVendorHighAmount,
  detectLateNightInvoice,
  detectDuplicateSuspicion,
  detectFrequencyChangeClient,
  detectCategoryOutlier,
] as const;

/**
 * Ejecuta todas las reglas y devuelve las anomalías detectadas.
 * Limita a 5 las más severas para evitar fatiga de alertas.
 */
export function detectAnomalies(input: AnomaliesInput): Anomaly[] {
  const all: Anomaly[] = [];
  for (const rule of ALL_RULES) {
    all.push(...rule(input));
  }
  const order: Record<Anomaly['severity'], number> = {
    critical: 0,
    warning: 1,
    info: 2,
  };
  return all.sort((a, b) => order[a.severity] - order[b.severity]).slice(0, 5);
}
