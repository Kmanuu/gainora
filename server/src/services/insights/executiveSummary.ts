// ============================================================================
// executiveSummary.ts — Resumen ejecutivo combinando varios insights
// ============================================================================
// Para el dashboard de un cierre semanal: combina los servicios anteriores
// y genera un payload listo para enviar por email o mostrar al cliente.
//
// Composición:
//   - MRR + ARR (bizMetricsForAdvisor)
//   - Cashflow 30 días (cashflowForecaster)
//   - Top 3 alertas (combinación de inactivity + renewals)
//   - 1 recomendación de plan (pricingPlanRecommender)
//   - Score AEAT promedio (placeholder fijo, calculable con vatBookValidator)
// ============================================================================

export interface ExecutiveSummaryInput {
  /** Fecha del informe. */
  reportDate: string;
  mrr: number;
  arr: number;
  cashAt30: number;
  cashAtRisk: boolean;
  topAlerts: Array<{
    kind: 'INACTIVITY' | 'RENEWAL' | 'CASHFLOW' | 'AEAT';
    title: string;
    urgency: 'CRITICAL' | 'URGENT' | 'NORMAL' | 'INFO';
  }>;
  aeatScoreOverall: number; // 0-100
  recommendedPlanAction?: 'STAY' | 'UPGRADE' | 'DOWNGRADE';
}

export interface ExecutiveSummary {
  reportDate: string;
  headline: string;
  bullets: string[];
  kpis: Array<{ label: string; value: string }>;
  recommendations: string[];
  /** Salud global 0-100 (combina varios factores). */
  overallHealthScore: number;
  /** Tono general. */
  tone: 'EXCELLENT' | 'GOOD' | 'WARNING' | 'CRITICAL';
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function buildExecutiveSummary(input: ExecutiveSummaryInput): ExecutiveSummary {
  // Cálculo de overallHealthScore = combinación ponderada
  const criticalAlerts = input.topAlerts.filter((a) => a.urgency === 'CRITICAL').length;
  const urgentAlerts = input.topAlerts.filter((a) => a.urgency === 'URGENT').length;

  let score = 100;
  score -= criticalAlerts * 25;
  score -= urgentAlerts * 12;
  if (input.cashAtRisk) score -= 20;
  score = Math.max(0, Math.min(100, Math.round((score + input.aeatScoreOverall) / 2)));

  let tone: ExecutiveSummary['tone'];
  if (score >= 85) tone = 'EXCELLENT';
  else if (score >= 65) tone = 'GOOD';
  else if (score >= 40) tone = 'WARNING';
  else tone = 'CRITICAL';

  const headline =
    tone === 'EXCELLENT'
      ? `🟢 Semana fuerte: MRR ${input.mrr.toFixed(0)}€, salud ${score}/100`
      : tone === 'GOOD'
        ? `🔵 Semana estable: MRR ${input.mrr.toFixed(0)}€, salud ${score}/100`
        : tone === 'WARNING'
          ? `🟡 Atención: ${criticalAlerts + urgentAlerts} alertas activas, salud ${score}/100`
          : `🔴 Crítico: requieren acción inmediata, salud ${score}/100`;

  const bullets: string[] = [];
  bullets.push(`MRR: ${input.mrr.toFixed(2)}€ · ARR: ${input.arr.toFixed(2)}€`);
  bullets.push(
    `Cashflow proyectado a 30 días: ${input.cashAt30.toFixed(2)}€${input.cashAtRisk ? ' ⚠️ con riesgo' : ''}`,
  );
  bullets.push(`Score AEAT promedio: ${input.aeatScoreOverall}/100`);
  if (criticalAlerts > 0)
    bullets.push(`${criticalAlerts} alerta(s) CRÍTICA(s) requieren acción HOY`);
  for (const a of input.topAlerts.slice(0, 3)) {
    bullets.push(`[${a.urgency}] ${a.kind} — ${a.title}`);
  }

  const kpis: ExecutiveSummary['kpis'] = [
    { label: 'MRR', value: `${input.mrr.toFixed(2)} €` },
    { label: 'ARR', value: `${input.arr.toFixed(2)} €` },
    { label: 'Cash 30d', value: `${input.cashAt30.toFixed(2)} €` },
    { label: 'Salud global', value: `${score}/100` },
    { label: 'Score AEAT', value: `${input.aeatScoreOverall}/100` },
  ];

  const recommendations: string[] = [];
  if (input.cashAtRisk) {
    recommendations.push('Activa el scheduler de emisión óptima para acelerar cobros.');
  }
  if (criticalAlerts > 0) {
    recommendations.push(
      `Atiende ${criticalAlerts} alerta(s) crítica(s) antes de cerrar la semana.`,
    );
  }
  if (input.recommendedPlanAction === 'UPGRADE') {
    recommendations.push('Tu uso supera tu plan actual — considera upgrade.');
  } else if (input.recommendedPlanAction === 'DOWNGRADE') {
    recommendations.push('Tu uso cabe en plan inferior — podrías ahorrar.');
  }
  if (input.aeatScoreOverall < 80) {
    recommendations.push('Revisa el libro de IVA — hay margen de mejora en cumplimiento.');
  }
  if (recommendations.length === 0) {
    recommendations.push('Todo bajo control. Mantén el ritmo.');
  }

  return {
    reportDate: input.reportDate,
    headline,
    bullets,
    kpis,
    recommendations,
    overallHealthScore: score,
    tone,
  };
}
