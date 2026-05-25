// ============================================================================
// socialSecurityCalc.ts — Calculadora cuota Seguridad Social autónomos
// ============================================================================
// PLAN_DISENO_FRONT B3. Reforma 2023+: el autónomo elige base de cotización
// según ingresos REALES. Tablas vigentes 2026.
//
// Tramos 2026 (Real Decreto-ley 13/2022 modificado):
//   Rendimiento neto    Base mínima    Base máxima    Cuota mensual
//   <670                751,63          849,67          230 (aprox)
//   670-900             849,67          900,00          260
//   900-1166,67         898,69          1166,70         275
//   1166,70-1500        950,98          1500            290
//   1500-1700           960,78          1700            294
//   1700-1850           1043,75         1850            319
//   1850-2030           1071,03         2030            327
//   2030-2330           1126,18         2330            344
//   2330-2760           1190,02         2760            363
//   2760-3190           1242,06         3190            379
//   3190-3620           1399,43         3620            427
//   3620-4050           1518,38         4050            463
//   4050-6000           1758,52         4720,50         536
//   >6000               1758,52         4720,50         536 (más voluntario)
// ============================================================================

export interface SSTramo {
  /** Rendimiento neto mensual mínimo (€) */
  netIncomeMin: number;
  /** Rendimiento neto mensual máximo (€). null = sin límite superior */
  netIncomeMax: number | null;
  /** Base mínima cotización (€) */
  baseMin: number;
  /** Base máxima cotización (€) */
  baseMax: number;
  /** Cuota mínima mensual aproximada (€) — aplicando tipo 31,2% */
  monthlyMinFee: number;
}

const TRAMOS_2026: SSTramo[] = [
  { netIncomeMin: 0, netIncomeMax: 670, baseMin: 751.63, baseMax: 849.67, monthlyMinFee: 230 },
  { netIncomeMin: 670, netIncomeMax: 900, baseMin: 849.67, baseMax: 900, monthlyMinFee: 260 },
  { netIncomeMin: 900, netIncomeMax: 1166.7, baseMin: 898.69, baseMax: 1166.7, monthlyMinFee: 275 },
  { netIncomeMin: 1166.7, netIncomeMax: 1500, baseMin: 950.98, baseMax: 1500, monthlyMinFee: 290 },
  { netIncomeMin: 1500, netIncomeMax: 1700, baseMin: 960.78, baseMax: 1700, monthlyMinFee: 294 },
  { netIncomeMin: 1700, netIncomeMax: 1850, baseMin: 1043.75, baseMax: 1850, monthlyMinFee: 319 },
  { netIncomeMin: 1850, netIncomeMax: 2030, baseMin: 1071.03, baseMax: 2030, monthlyMinFee: 327 },
  { netIncomeMin: 2030, netIncomeMax: 2330, baseMin: 1126.18, baseMax: 2330, monthlyMinFee: 344 },
  { netIncomeMin: 2330, netIncomeMax: 2760, baseMin: 1190.02, baseMax: 2760, monthlyMinFee: 363 },
  { netIncomeMin: 2760, netIncomeMax: 3190, baseMin: 1242.06, baseMax: 3190, monthlyMinFee: 379 },
  { netIncomeMin: 3190, netIncomeMax: 3620, baseMin: 1399.43, baseMax: 3620, monthlyMinFee: 427 },
  { netIncomeMin: 3620, netIncomeMax: 4050, baseMin: 1518.38, baseMax: 4050, monthlyMinFee: 463 },
  { netIncomeMin: 4050, netIncomeMax: null, baseMin: 1758.52, baseMax: 4720.5, monthlyMinFee: 536 },
];

const NEW_AUTONOMO_FLAT_RATE = 80; // €/mes durante los 12 primeros meses (tarifa plana)

export interface SSCalcInput {
  /** Rendimiento neto MENSUAL (no anual) estimado (€) */
  monthlyNetIncome: number;
  /** Meses como autónomo (para tarifa plana primer año) */
  monthsAsFreelance: number;
  /** Si elige una base superior voluntariamente */
  voluntaryHigherBase?: number;
}

export interface SSCalcResult {
  applicableTramo: SSTramo;
  /** Cuota mensual recomendada (€) */
  recommendedMonthlyFee: number;
  /** Cuota anual proyectada (€) */
  yearlyFee: number;
  /** Mensaje humano */
  humanMessage: string;
  /** Si está bajo tarifa plana del primer año */
  isFlatRate: boolean;
  /** Tu base actual está aplicada o no */
  baseExplanation: string;
}

export function calculateSocialSecurity(input: SSCalcInput): SSCalcResult {
  // Tarifa plana primer año (≤12 meses)
  if (input.monthsAsFreelance < 12) {
    return {
      applicableTramo: TRAMOS_2026[0]!,
      recommendedMonthlyFee: NEW_AUTONOMO_FLAT_RATE,
      yearlyFee: NEW_AUTONOMO_FLAT_RATE * 12,
      humanMessage: `Llevas ${input.monthsAsFreelance} meses como autónomo — estás en la tarifa plana de 80€/mes durante los 12 primeros meses (Disposición Adicional 18ª TR-LGSS).`,
      isFlatRate: true,
      baseExplanation: 'Base mínima de la tarifa plana.',
    };
  }

  // Buscar tramo aplicable
  let tramo = TRAMOS_2026[0]!;
  for (const t of TRAMOS_2026) {
    if (
      input.monthlyNetIncome >= t.netIncomeMin &&
      (t.netIncomeMax === null || input.monthlyNetIncome < t.netIncomeMax)
    ) {
      tramo = t;
      break;
    }
  }

  let fee = tramo.monthlyMinFee;
  let baseExplanation = `Base mínima del tramo (${tramo.baseMin}€) — cuota ${fee}€/mes.`;

  // Si elige base voluntaria superior, recalcular
  if (input.voluntaryHigherBase && input.voluntaryHigherBase > tramo.baseMin) {
    const validBase = Math.min(input.voluntaryHigherBase, tramo.baseMax);
    fee = Math.round(validBase * 0.312); // tipo aproximado contingencias comunes + profesional
    baseExplanation = `Has elegido base voluntaria ${validBase}€ — cuota ${fee}€/mes (mayor pensión futura).`;
  }

  return {
    applicableTramo: tramo,
    recommendedMonthlyFee: fee,
    yearlyFee: fee * 12,
    humanMessage: `Con un rendimiento neto mensual de ${input.monthlyNetIncome.toFixed(0)}€, tu tramo es ${tramo.netIncomeMin}-${tramo.netIncomeMax ?? '∞'}€. Cuota recomendada: ${fee}€/mes (${(fee * 12).toFixed(0)}€/año).`,
    isFlatRate: false,
    baseExplanation,
  };
}

/**
 * Proyecta cuota anual basada en ingresos del año anterior.
 */
export function projectAnnualSS(annualNetIncome: number, monthsAsFreelance: number): SSCalcResult {
  const monthlyAvg = annualNetIncome / 12;
  return calculateSocialSecurity({
    monthlyNetIncome: monthlyAvg,
    monthsAsFreelance,
  });
}
