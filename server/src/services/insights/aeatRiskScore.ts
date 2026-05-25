// ============================================================================
// aeatRiskScore.ts — Score de riesgo de inspección AEAT preventivo
// ============================================================================
// PLAN_UNICIDAD Ola U1.2 — Diego: "este score es el diferenciador que NADIE
// se atreve. Holded vende a asesorías; nosotros nos ponemos del lado del
// autónomo".
//
// Heurísticas basadas en el Plan Anual de Control Tributario AEAT (público
// cada año en BOE) y criterios conocidos por la práctica fiscal. NO son
// reglas oficiales de Hacienda — son indicadores que correlacionan con
// inspección según informes de FEDAIA, AEDAF y datos públicos AEAT.
//
// IMPORTANTE: la salida NO promete nada. Mensaje tranquilizador.
// ============================================================================

export interface RiskFactor {
  factorId: string;
  /** Cuánto suma al score base de 100 (negativo = baja el score) */
  weight: number;
  /** Título corto */
  title: string;
  /** Explicación humana sin alarma */
  body: string;
  /** Cita normativa o de criterio AEAT */
  reference: string;
}

export interface AeatRiskScoreInput {
  /** Año fiscal de referencia */
  year: number;
  /** Ingresos brutos totales del año (€) */
  totalIncome: number;
  /** Gastos totales del año (€) */
  totalExpenses: number;
  /** Ingresos por trimestre [Q1, Q2, Q3, Q4] */
  incomeByQuarter: [number, number, number, number];
  /** % de operaciones marcadas como exentas IVA (0-100) */
  exemptOperationsPct: number;
  /** Pagos en efectivo declarados > 1.000€ */
  cashPaymentsOver1k: number;
  /** Facturas con importe "redondo" sospechoso (1000, 5000, 10000...) */
  roundAmountInvoicesCount: number;
  /** Total facturas del año */
  totalInvoices: number;
  /** Facturas emitidas en el último día del mes (concentración) */
  lastDayOfMonthInvoices: number;
  /** Total IRPF retenido en facturas emitidas */
  totalIrpfWithheld: number;
  /** Tipo de IRPF aplicado promedio (%) */
  avgIrpfRate: number;
  /** NIFs receptores marcados con problemas (paraísos / dados de baja) */
  problematicReceivers: number;
  /** Sector estimado (CNAE primario) — opcional */
  sectorCode?: string;
  /** Ratio gasto/ingreso medio del sector (0-1) — opcional */
  sectorExpenseRatio?: number;
}

export interface AeatRiskScoreOutput {
  /** Score 0-100 — 100 = perfil con cero indicadores; 0 = máximo riesgo */
  score: number;
  /** Banda del score */
  band: 'verde' | 'ámbar' | 'rojo';
  /** Top factores que están bajando el score, ordenados por peso */
  topFactors: RiskFactor[];
  /** Mensaje humano tranquilizador o de aviso */
  humanMessage: string;
}

// ---------------------------------------------------------------------------
// Reglas de detección
// ---------------------------------------------------------------------------

function ratioExpenseIncome(input: AeatRiskScoreInput): RiskFactor | null {
  if (input.totalIncome <= 0) return null;
  const ratio = input.totalExpenses / input.totalIncome;
  // Anomalía vs sector si dato disponible; si no, vs heurística general
  const sectorRef = input.sectorExpenseRatio ?? 0.4;
  const diff = Math.abs(ratio - sectorRef);
  if (diff > 0.3) {
    return {
      factorId: 'expense-income-ratio',
      weight: -15,
      title: 'Ratio gasto/ingreso fuera del sector',
      body: `Tu ratio de gasto/ingreso es ${(ratio * 100).toFixed(0)}%. La media de tu sector ronda el ${(sectorRef * 100).toFixed(0)}%. Esto puede ser legítimo (mucha inversión inicial, año atípico) pero AEAT lo mira.`,
      reference: 'Plan Anual Control Tributario AEAT — sección riesgo',
    };
  }
  return null;
}

function quarterlyVariation(input: AeatRiskScoreInput): RiskFactor | null {
  const [q1, q2, q3, q4] = input.incomeByQuarter;
  const avg = (q1 + q2 + q3 + q4) / 4;
  if (avg <= 0) return null;
  const maxDev = Math.max(
    Math.abs(q1 - avg),
    Math.abs(q2 - avg),
    Math.abs(q3 - avg),
    Math.abs(q4 - avg),
  );
  const devRatio = maxDev / avg;
  if (devRatio > 0.6) {
    return {
      factorId: 'quarterly-variation',
      weight: -10,
      title: 'Fluctuación trimestral fuerte',
      body: `Uno de tus trimestres se separa más del 60% de la media. Si es legítimo (estacionalidad, contrato puntual), documenta el motivo. Hacienda compara trimestres entre sí.`,
      reference: 'Criterio AEDAF — variabilidad fiscal anual',
    };
  }
  return null;
}

function highExemptIvaRule(input: AeatRiskScoreInput): RiskFactor | null {
  if (input.exemptOperationsPct > 30) {
    return {
      factorId: 'high-exempt-iva',
      weight: -12,
      title: 'Alto porcentaje de operaciones exentas IVA',
      body: `El ${input.exemptOperationsPct.toFixed(0)}% de tus operaciones están exentas de IVA. Asegúrate de tener documentación que justifique cada exención (Art. 20 LIVA u otras).`,
      reference: 'Art. 20 LIVA — exenciones (justificación obligatoria)',
    };
  }
  return null;
}

function cashPaymentsRule(input: AeatRiskScoreInput): RiskFactor | null {
  if (input.cashPaymentsOver1k > 0) {
    return {
      factorId: 'cash-payments-over-1k',
      weight: -20,
      title: 'Pagos en efectivo superiores a 1.000€',
      body: `Has registrado ${input.cashPaymentsOver1k} pagos en efectivo >1.000€. La Ley Antifraude 11/2021 prohibe pagos en efectivo entre empresarios por encima de ese umbral — multa hasta 25% del importe.`,
      reference: 'Art. 7 Ley 11/2021 — limitación pagos en efectivo',
    };
  }
  return null;
}

function roundAmountInvoicesRule(input: AeatRiskScoreInput): RiskFactor | null {
  if (input.totalInvoices === 0) return null;
  const ratio = input.roundAmountInvoicesCount / input.totalInvoices;
  if (ratio > 0.4 && input.totalInvoices >= 10) {
    return {
      factorId: 'round-amount-invoices',
      weight: -8,
      title: 'Muchas facturas con importes redondos',
      body: `El ${(ratio * 100).toFixed(0)}% de tus facturas tienen importes redondos (1000, 5000…). Es lícito, pero AEAT lo mira porque correlaciona con presupuestos a posteriori. Si tus precios reales tienen céntimos, refléjalo.`,
      reference: 'Criterio práctico — patrón de facturas inventadas',
    };
  }
  return null;
}

function lastDayConcentrationRule(input: AeatRiskScoreInput): RiskFactor | null {
  if (input.totalInvoices === 0) return null;
  const ratio = input.lastDayOfMonthInvoices / input.totalInvoices;
  if (ratio > 0.35) {
    return {
      factorId: 'last-day-concentration',
      weight: -6,
      title: 'Concentración de facturas al final del mes',
      body: `El ${(ratio * 100).toFixed(0)}% de tus facturas se emiten el último día del mes. Si tus servicios se prestan a lo largo del mes, considera emitir con fecha real de prestación.`,
      reference: 'Criterio Manual IVA cap. devengo',
    };
  }
  return null;
}

function problematicReceiversRule(input: AeatRiskScoreInput): RiskFactor | null {
  if (input.problematicReceivers > 0) {
    return {
      factorId: 'problematic-receivers',
      weight: -25,
      title: 'Clientes con problemas registrales',
      body: `Tienes ${input.problematicReceivers} cliente(s) con NIF dado de baja en AEAT o domicilio en paraíso fiscal listado. Esto invalida deducciones y obliga a regularizar.`,
      reference: 'RD 1065/2007 — comprobación de actividad',
    };
  }
  return null;
}

function noExpensesRule(input: AeatRiskScoreInput): RiskFactor | null {
  if (input.totalIncome > 10000 && input.totalExpenses === 0) {
    return {
      factorId: 'no-expenses',
      weight: -18,
      title: 'Ingresos pero cero gastos declarados',
      body: `Has facturado ${input.totalIncome.toFixed(0)}€ pero NO has declarado ningún gasto. Es muy raro — incluso un autónomo digital tiene gastos (suministros, alquiler, formación). AEAT lo señala.`,
      reference: 'Criterio práctico AEDAF — perfil inexplicable',
    };
  }
  return null;
}

function nearThresholdRule(input: AeatRiskScoreInput): RiskFactor | null {
  // SII obligatorio >6M€ — improbable; pero módulos hasta 250k anuales
  // RECARGO equivalencia: comercio minorista
  // VAT MOSS intracomunitario: 10.000€
  const thresholds = [
    { value: 6_000_000, name: 'SII obligatorio' },
    { value: 250_000, name: 'régimen módulos' },
    { value: 10_000, name: 'umbral VAT MOSS intracomunitario' },
  ];
  for (const t of thresholds) {
    const diff = Math.abs(input.totalIncome - t.value);
    if (diff < t.value * 0.05 && input.totalIncome < t.value) {
      return {
        factorId: `near-threshold-${t.name}`,
        weight: -5,
        title: `Cerca del umbral ${t.name}`,
        body: `Te falta poco para cruzar el umbral de ${t.value.toLocaleString('es-ES')}€ del ${t.name}. Anticipa qué cambia si lo superas para no llevarte sustos.`,
        reference: `Umbral oficial — ${t.name}`,
      };
    }
  }
  return null;
}

function irpfWithholdingMismatchRule(input: AeatRiskScoreInput): RiskFactor | null {
  if (input.totalIncome <= 0) return null;
  // El IRPF retenido debería estar aproximadamente income * avgRate
  const expectedIrpf = input.totalIncome * (input.avgIrpfRate / 100);
  if (expectedIrpf <= 0) return null;
  const ratio = input.totalIrpfWithheld / expectedIrpf;
  if (ratio < 0.7 || ratio > 1.3) {
    return {
      factorId: 'irpf-mismatch',
      weight: -8,
      title: 'IRPF retenido no cuadra con tu tasa promedio',
      body: `Has retenido ${input.totalIrpfWithheld.toFixed(0)}€ de IRPF, pero según tu tipo declarado (${input.avgIrpfRate}%) y tu facturación deberías rondar ${expectedIrpf.toFixed(0)}€. Revisa el % aplicado.`,
      reference: 'Art. 95 RIRPF — tipos retención',
    };
  }
  return null;
}

const ALL_RULES = [
  ratioExpenseIncome,
  quarterlyVariation,
  highExemptIvaRule,
  cashPaymentsRule,
  roundAmountInvoicesRule,
  lastDayConcentrationRule,
  problematicReceiversRule,
  noExpensesRule,
  nearThresholdRule,
  irpfWithholdingMismatchRule,
] as const;

/**
 * Calcula el score 0-100 y enumera los factores que más pesan.
 */
export function computeRiskScore(input: AeatRiskScoreInput): AeatRiskScoreOutput {
  const factors: RiskFactor[] = [];
  for (const rule of ALL_RULES) {
    const f = rule(input);
    if (f) factors.push(f);
  }

  const baseScore = 100;
  const totalDeduction = factors.reduce((s, f) => s + Math.abs(f.weight), 0);
  const score = Math.max(0, Math.min(100, baseScore - totalDeduction));

  let band: 'verde' | 'ámbar' | 'rojo';
  if (score >= 75) band = 'verde';
  else if (score >= 45) band = 'ámbar';
  else band = 'rojo';

  // Top 3 factores por peso absoluto
  const topFactors = [...factors]
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))
    .slice(0, 3);

  const humanMessage = buildHumanMessage(score, band, topFactors);

  return { score, band, topFactors, humanMessage };
}

function buildHumanMessage(
  score: number,
  band: 'verde' | 'ámbar' | 'rojo',
  topFactors: RiskFactor[],
): string {
  if (band === 'verde') {
    return `Tu perfil fiscal está limpio (score ${score}/100). Sin indicadores notables de los que Hacienda mira. Sigue así.`;
  }
  if (band === 'ámbar') {
    const top = topFactors[0]?.title ?? 'varios factores';
    return `Tu perfil tiene algo que merece atención (score ${score}/100). El factor principal: ${top.toLowerCase()}. No es alarma — es una invitación a revisar.`;
  }
  return `Tu perfil tiene varios indicadores que AEAT mira con atención (score ${score}/100). No significa que vayas a tener inspección — significa que conviene revisar los puntos detectados. Habla con tu asesor.`;
}
