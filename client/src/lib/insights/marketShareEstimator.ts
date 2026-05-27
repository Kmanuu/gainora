// ============================================================================
// marketShareEstimator.ts — Estima tu cuota de mercado vs competidores
// ============================================================================
// Modo asesor B2B2C: ayuda a vender mostrando estimaciones de market share
// frente a competidores conocidos.
// ============================================================================

export type Competitor = 'HOLDED' | 'ANFIX' | 'CONTASIMPLE' | 'QUIPU' | 'A3' | 'OTHER';

export interface MarketShareInput {
  /** Cuota mensual de Gainora estimada (pacientes activos × ARPA mensual). */
  gainoraMRR: number;
  /** Cuotas declaradas o estimadas competidores. Si no se proporciona, se usan
   *  estimaciones por defecto basadas en informes públicos 2025. */
  competitorMRRs?: Partial<Record<Competitor, number>>;
}

export interface ShareResult {
  competitor: Competitor | 'GAINORA';
  mrr: number;
  sharePercent: number;
}

export interface MarketShareReport {
  totalMarketMRR: number;
  gainoraShare: number; // 0..1
  shares: ShareResult[];
  /** Posición de Gainora 1-based. */
  position: number;
  /** Crecimiento necesario en MRR para escalar 1 puesto. */
  gapToNext: number | null;
  humanMessage: string;
}

// Estimaciones públicas de cuotas mensuales agregadas — orientativo.
const DEFAULT_COMPETITORS: Record<Competitor, number> = {
  HOLDED: 1_200_000,
  ANFIX: 480_000,
  CONTASIMPLE: 350_000,
  QUIPU: 720_000,
  A3: 2_300_000,
  OTHER: 1_500_000,
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function estimateMarketShare(input: MarketShareInput): MarketShareReport {
  const competitors = { ...DEFAULT_COMPETITORS, ...input.competitorMRRs };

  const entries: ShareResult[] = [
    { competitor: 'GAINORA', mrr: input.gainoraMRR, sharePercent: 0 },
    ...Object.entries(competitors).map(([k, v]) => ({
      competitor: k as Competitor,
      mrr: v,
      sharePercent: 0,
    })),
  ];

  const totalMarketMRR = entries.reduce((a, e) => a + e.mrr, 0);
  for (const e of entries) {
    e.sharePercent = totalMarketMRR > 0 ? round2((e.mrr / totalMarketMRR) * 100) : 0;
  }
  entries.sort((a, b) => b.mrr - a.mrr);

  const position = entries.findIndex((e) => e.competitor === 'GAINORA') + 1;
  const nextAbove = entries[position - 2];
  const gapToNext = nextAbove ? round2(nextAbove.mrr - input.gainoraMRR) : null;

  const gainoraShare = input.gainoraMRR / Math.max(1, totalMarketMRR);

  const humanMessage =
    position === 1
      ? `🏆 Gainora líder del mercado con ${(gainoraShare * 100).toFixed(2)}% de cuota.`
      : `Posición #${position}. Faltan ${gapToNext?.toFixed(0) ?? '?'} €/mes para escalar al puesto #${position - 1}.`;

  return {
    totalMarketMRR: round2(totalMarketMRR),
    gainoraShare: Math.round(gainoraShare * 10000) / 10000,
    shares: entries,
    position,
    gapToNext,
    humanMessage,
  };
}
