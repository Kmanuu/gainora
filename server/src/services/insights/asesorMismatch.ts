// ============================================================================
// asesorMismatch.ts — Detección de errores DEL asesor humano
// ============================================================================
// PLAN_UNICIDAD Ola U1.1 — feature única que NINGÚN competidor tiene:
// la app del autónomo no asume que el asesor humano tiene razón. Le
// pregunta "según mis números, deberías haber declarado X — tú declaraste
// Y. ¿Lo revisamos?".
//
// Función PURA: recibe lo que Gainora calcula + lo que el usuario dice
// que el asesor presentó, y produce lista de discrepancias clasificadas
// por severidad.
//
// IMPORTANTE: el copy de la salida NO acusa al asesor. Se asume que él
// puede tener información que Gainora no — sólo invitamos a contrastarlo.
// ============================================================================

export type Severity = 'info' | 'warning' | 'critical';

export interface TaxFiling {
  /** Modelo presentado: 303, 130, 390, 349, 347, 111, 115, 100 */
  modelCode: '303' | '130' | '390' | '349' | '347' | '111' | '115' | '100';
  /** Año fiscal */
  year: number;
  /** Trimestre (1-4) o null para modelos anuales */
  quarter: 1 | 2 | 3 | 4 | null;
  /** Importe declarado a ingresar (o a devolver si negativo) */
  amountToPay: number;
  /** Casillas específicas declaradas (opcional, mejora detección) */
  fields?: Record<string, number>;
}

export interface DiscrepancyMismatch {
  /** Identificador único de la regla que disparó */
  ruleId: string;
  severity: Severity;
  /** Título corto para mostrar en lista */
  title: string;
  /** Descripción humana sin acusar */
  body: string;
  /** Nombre del campo en conflicto */
  fieldName: string;
  /** Valor calculado por Gainora */
  gainoraValue: number;
  /** Valor declarado por el asesor */
  asesorValue: number;
  /** Diferencia absoluta */
  diff: number;
  /** Diferencia porcentual respecto al valor de Gainora */
  diffPct: number;
  /** Acción sugerida */
  suggestedAction: string;
}

export interface CompareInput {
  gainoraCalc: TaxFiling;
  asesorFiling: TaxFiling;
  /** Umbral en € por debajo del cual no se reporta (default 5€) */
  toleranceEur?: number;
  /** Umbral en % por debajo del cual no se reporta (default 1%) */
  tolerancePct?: number;
}

const DEFAULT_TOLERANCE_EUR = 5;
const DEFAULT_TOLERANCE_PCT = 1;

function pct(a: number, b: number): number {
  if (a === 0) return b === 0 ? 0 : 100;
  return Math.abs((a - b) / a) * 100;
}

function severityFromDiff(diff: number, diffPct: number): Severity {
  if (diff > 500 || diffPct > 20) return 'critical';
  if (diff > 50 || diffPct > 5) return 'warning';
  return 'info';
}

/**
 * Compara lo que Gainora calcula con lo que el usuario dice que el asesor
 * declaró. Devuelve discrepancias clasificadas.
 *
 * Reglas:
 * - Si el modelo NO coincide (uno es 303 y el otro 130), error de entrada.
 * - Si año/Q no coinciden, error de entrada.
 * - Si la diferencia está dentro de la tolerancia, NO se reporta.
 * - Si la diferencia supera la tolerancia, se clasifica info/warning/critical.
 * - Si hay desglose por campo en ambos, se comparan campo por campo.
 */
export function compareTaxFiling(input: CompareInput): DiscrepancyMismatch[] {
  const { gainoraCalc, asesorFiling } = input;
  const tolerance = input.toleranceEur ?? DEFAULT_TOLERANCE_EUR;
  const tolerancePct = input.tolerancePct ?? DEFAULT_TOLERANCE_PCT;

  if (gainoraCalc.modelCode !== asesorFiling.modelCode) {
    throw new Error(
      `No se pueden comparar modelos distintos: ${gainoraCalc.modelCode} vs ${asesorFiling.modelCode}`,
    );
  }
  if (gainoraCalc.year !== asesorFiling.year) {
    throw new Error(`Años distintos: ${gainoraCalc.year} vs ${asesorFiling.year}`);
  }
  if (gainoraCalc.quarter !== asesorFiling.quarter) {
    throw new Error(`Trimestres distintos: ${gainoraCalc.quarter} vs ${asesorFiling.quarter}`);
  }

  const discrepancies: DiscrepancyMismatch[] = [];

  // Total a pagar
  const totalDiff = Math.abs(gainoraCalc.amountToPay - asesorFiling.amountToPay);
  const totalDiffPct = pct(gainoraCalc.amountToPay, asesorFiling.amountToPay);
  if (totalDiff > tolerance && totalDiffPct > tolerancePct) {
    const sev = severityFromDiff(totalDiff, totalDiffPct);
    discrepancies.push({
      ruleId: 'mismatch-total',
      severity: sev,
      title: `Discrepancia en el total declarado del modelo ${gainoraCalc.modelCode}`,
      body: `Según tus datos en Gainora, deberías pagar ${gainoraCalc.amountToPay.toFixed(2)}€. Tu asesor declaró ${asesorFiling.amountToPay.toFixed(2)}€. Hay una diferencia de ${totalDiff.toFixed(2)}€ (${totalDiffPct.toFixed(1)}%).`,
      fieldName: 'amountToPay',
      gainoraValue: gainoraCalc.amountToPay,
      asesorValue: asesorFiling.amountToPay,
      diff: totalDiff,
      diffPct: totalDiffPct,
      suggestedAction:
        'Esto puede deberse a información que tu asesor tiene y Gainora no (por ejemplo gastos que llegaron tarde). Coméntalo con él/ella sin alarmas — la mayoría de discrepancias se explican.',
    });
  }

  // Comparación campo por campo si ambos lo tienen
  if (gainoraCalc.fields && asesorFiling.fields) {
    const allKeys = new Set<string>([
      ...Object.keys(gainoraCalc.fields),
      ...Object.keys(asesorFiling.fields),
    ]);
    for (const key of allKeys) {
      const gVal = gainoraCalc.fields[key] ?? 0;
      const aVal = asesorFiling.fields[key] ?? 0;
      const diff = Math.abs(gVal - aVal);
      const diffPct = pct(gVal, aVal);
      if (diff > tolerance && diffPct > tolerancePct) {
        const sev = severityFromDiff(diff, diffPct);
        discrepancies.push({
          ruleId: `mismatch-field-${key}`,
          severity: sev,
          title: `Discrepancia en la casilla ${key}`,
          body: `Gainora calcula ${gVal.toFixed(2)}€ para la casilla ${key}. Tu asesor declaró ${aVal.toFixed(2)}€. Diferencia: ${diff.toFixed(2)}€.`,
          fieldName: key,
          gainoraValue: gVal,
          asesorValue: aVal,
          diff,
          diffPct,
          suggestedAction:
            'Revisa qué facturas o gastos están agregados en esta casilla. Si tu asesor utilizó documentación que tú no introdujiste en Gainora, no hay error — solo info que Gainora no tenía.',
        });
      }
    }
  }

  // Ordenar por severidad
  const order: Record<Severity, number> = { critical: 0, warning: 1, info: 2 };
  discrepancies.sort((a, b) => order[a.severity] - order[b.severity]);

  return discrepancies;
}

/**
 * Mensaje "todo cuadra" — para mostrar al usuario cuando NO hay
 * discrepancias relevantes. Diferenciador tranquilizador.
 */
export function buildNoMismatchMessage(input: CompareInput): string {
  const { gainoraCalc } = input;
  const quarter = gainoraCalc.quarter
    ? `Q${gainoraCalc.quarter} ${gainoraCalc.year}`
    : `${gainoraCalc.year}`;
  return `Tu modelo ${gainoraCalc.modelCode} del ${quarter} cuadra con lo que Gainora calcula (±${input.toleranceEur ?? DEFAULT_TOLERANCE_EUR}€). Tu asesor lo ha presentado bien.`;
}
