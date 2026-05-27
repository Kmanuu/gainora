// ============================================================================
// revenueAttribution.ts — Atribución de facturación por fuente
// ============================================================================
// Atribuye cada factura a la "fuente de adquisición" del cliente para que el
// autónomo sepa qué canal de captación le funciona.
//
// Fuentes típicas: 'WORD_OF_MOUTH', 'WEB', 'LINKEDIN', 'INSTAGRAM',
//                  'GOOGLE_ADS', 'COLD_OUTREACH', 'EVENT', 'REFERRAL_FROM_<X>',
//                  'OTHER'.
//
// Agrega:
//   - Ingresos totales por fuente
//   - Cuenta de clientes por fuente
//   - Coste medio adquisición si se proporciona CAC por fuente
//   - ROI = ingresos / coste
//   - Top 3 fuentes
// ============================================================================

export interface AttributedInvoice {
  invoiceId: string;
  clientId: string;
  source: string;
  amount: number;
  /** YYYY-MM-DD */
  date: string;
}

export interface SourceCosts {
  /** Coste total en € invertido en esta fuente durante el periodo. */
  [source: string]: number;
}

export interface AttributionPeriodInput {
  invoices: AttributedInvoice[];
  /** Coste por fuente (publicidad pagada, eventos, etc). */
  costs?: SourceCosts;
  /** Rango de análisis. Si no se da, todo el histórico. */
  from?: string;
  to?: string;
}

export interface SourceBreakdown {
  source: string;
  revenue: number;
  uniqueClients: number;
  cost: number;
  /** Ingresos / coste. Infinity si coste 0 e ingresos>0. 0 si nada. */
  roi: number;
  avgPerClient: number;
}

export interface AttributionResult {
  totalRevenue: number;
  totalCost: number;
  breakdown: SourceBreakdown[];
  topSources: string[];
  /** Fuente con mejor ROI (con coste >0). */
  bestRoiSource: string | null;
  /** Fuente que aporta más ingresos brutos. */
  topRevenueSource: string | null;
}

// ---- API ------------------------------------------------------------------

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function analyzeAttribution(input: AttributionPeriodInput): AttributionResult {
  const filtered = input.invoices.filter((inv) => {
    if (input.from && inv.date < input.from) return false;
    if (input.to && inv.date > input.to) return false;
    return true;
  });

  const bySource = new Map<string, { revenue: number; clients: Set<string> }>();
  for (const inv of filtered) {
    const entry = bySource.get(inv.source) ?? { revenue: 0, clients: new Set<string>() };
    entry.revenue += inv.amount;
    entry.clients.add(inv.clientId);
    bySource.set(inv.source, entry);
  }

  const costs = input.costs ?? {};
  const breakdown: SourceBreakdown[] = [];

  for (const [source, data] of bySource) {
    const cost = costs[source] ?? 0;
    const revenue = round2(data.revenue);
    const roi = cost > 0 ? round2(revenue / cost) : revenue > 0 ? Infinity : 0;
    breakdown.push({
      source,
      revenue,
      uniqueClients: data.clients.size,
      cost: round2(cost),
      roi,
      avgPerClient: data.clients.size > 0 ? round2(revenue / data.clients.size) : 0,
    });
  }

  // Añadir fuentes con coste sin ingresos
  for (const [source, cost] of Object.entries(costs)) {
    if (!bySource.has(source) && cost > 0) {
      breakdown.push({
        source,
        revenue: 0,
        uniqueClients: 0,
        cost: round2(cost),
        roi: 0,
        avgPerClient: 0,
      });
    }
  }

  breakdown.sort((a, b) => b.revenue - a.revenue);

  const totalRevenue = round2(breakdown.reduce((a, b) => a + b.revenue, 0));
  const totalCost = round2(breakdown.reduce((a, b) => a + b.cost, 0));

  const topRevenueSource = breakdown[0]?.source ?? null;
  const withRoi = breakdown.filter((b) => b.cost > 0 && b.roi !== Infinity);
  const bestRoiSource =
    withRoi.length > 0 ? withRoi.reduce((a, b) => (a.roi > b.roi ? a : b)).source : null;
  const topSources = breakdown.slice(0, 3).map((b) => b.source);

  return {
    totalRevenue,
    totalCost,
    breakdown,
    topSources,
    bestRoiSource,
    topRevenueSource,
  };
}
