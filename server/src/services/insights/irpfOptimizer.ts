// ============================================================================
// irpfOptimizer.ts — Sugiere acciones fin-de-año para optimizar IRPF
// ============================================================================
// Mira el estado actual al cierre del año y propone movimientos legales:
//
//   - Aportar a plan de pensiones (hasta 1.500€ deducibles 2026)
//   - Aplazar facturación si estás cerca del salto de tramo
//   - Acelerar gastos deducibles dentro del año
//   - Activar Reserva de Capitalización (5% si SL, no aplica autónomo)
//   - Donativos (deducción 80% primeros 250€)
//   - Cuotas RETA voluntarias adicionales
// ============================================================================

import { TRAMOS_IRPF_2026 } from './modelo100Calc.js';

export interface IrpfOptimizerInput {
  /** Rendimiento neto previsto al cierre del año. */
  projectedNetIncome: number;
  /** Fecha de hoy YYYY-MM-DD. */
  today: string;
  /** Si ya aportó al plan de pensiones. */
  pensionPlanContribution?: number;
  /** Si ha hecho donativos al menos a una entidad acogida a 49/2002. */
  donationsThisYear?: number;
  /** Si tiene retenciones cobradas (autonomo recibe en facturas a profesionales). */
  withholdings?: number;
  /** Hijos a cargo. */
  numChildren?: number;
}

export interface IrpfSuggestion {
  id: string;
  category: 'PENSION' | 'TIMING' | 'EXPENSE' | 'DONATION' | 'OTHER';
  /** Estimación de ahorro de IRPF en €. */
  estimatedSaving: number;
  /** Prioridad 1 (alta) - 3 (baja). */
  priority: 1 | 2 | 3;
  title: string;
  description: string;
}

export interface IrpfOptimizerResult {
  marginalRate: number;
  suggestions: IrpfSuggestion[];
  totalPotentialSaving: number;
}

// ---- helpers --------------------------------------------------------------

function marginalRateAt(income: number): number {
  let last = TRAMOS_IRPF_2026[0]!.rate;
  let acc = 0;
  for (const b of TRAMOS_IRPF_2026) {
    if (b.upTo === null) return b.rate;
    if (income < b.upTo) return b.rate;
    acc = b.upTo;
    last = b.rate;
  }
  return last;
}

function nextBracketBoundary(income: number): number | null {
  for (const b of TRAMOS_IRPF_2026) {
    if (b.upTo !== null && income < b.upTo) return b.upTo;
  }
  return null;
}

// ---- API ------------------------------------------------------------------

export function optimizeIrpf(input: IrpfOptimizerInput): IrpfOptimizerResult {
  const marginal = marginalRateAt(input.projectedNetIncome);
  const suggestions: IrpfSuggestion[] = [];
  const monthsLeft = monthsToYearEnd(input.today);

  // 1) Plan de pensiones (1500€ deducible 2026)
  const PENSION_LIMIT = 1500;
  const alreadyPension = input.pensionPlanContribution ?? 0;
  const pensionRoom = PENSION_LIMIT - alreadyPension;
  if (pensionRoom > 0) {
    suggestions.push({
      id: 'pension-plan',
      category: 'PENSION',
      priority: 1,
      estimatedSaving: Math.round(pensionRoom * marginal * 100) / 100,
      title: `Aporta hasta ${pensionRoom}€ a un plan de pensiones`,
      description: `Te deduces al tipo marginal (${(marginal * 100).toFixed(0)}%). Plazo: 31 diciembre.`,
    });
  }

  // 2) Cerca de un salto de tramo
  const boundary = nextBracketBoundary(input.projectedNetIncome);
  if (boundary !== null && monthsLeft > 0) {
    const distanceToBoundary = boundary - input.projectedNetIncome;
    if (distanceToBoundary > 0 && distanceToBoundary < 3000) {
      // Próximo tramo (mayor)
      const nextRate = (
        TRAMOS_IRPF_2026.find(
          (b) =>
            b.upTo === boundary || (b.upTo === null && input.projectedNetIncome > boundary - 1),
        ) ?? { rate: marginal }
      ).rate;
      const idx = TRAMOS_IRPF_2026.findIndex((b) => b.upTo === boundary);
      const upperRate =
        idx >= 0 && idx + 1 < TRAMOS_IRPF_2026.length ? TRAMOS_IRPF_2026[idx + 1]!.rate : nextRate;
      const extraRate = Math.max(0, upperRate - marginal);
      if (extraRate > 0) {
        suggestions.push({
          id: 'defer-income',
          category: 'TIMING',
          priority: 2,
          estimatedSaving: Math.round(distanceToBoundary * extraRate * 100) / 100 / 2, // estimación conservadora
          title: 'Aplaza ingresos a enero',
          description: `Estás a ${distanceToBoundary.toFixed(0)}€ del siguiente tramo (+${(extraRate * 100).toFixed(0)}% IRPF). Aplazar una factura a enero te ahorra ${((distanceToBoundary * extraRate) / 2).toFixed(0)}€.`,
        });
      }
    }
  }

  // 3) Acelerar gastos deducibles (si quedan meses, propón comprar SW/curso/etc)
  if (monthsLeft >= 1) {
    suggestions.push({
      id: 'accelerate-expenses',
      category: 'EXPENSE',
      priority: 2,
      estimatedSaving: Math.round(500 * marginal * 100) / 100,
      title: 'Anticipa gastos profesionales',
      description: `Si tenías previsto comprar SW, formación o herramientas en enero, hazlo en diciembre. Cada 500€ de gasto te ahorra ${(500 * marginal).toFixed(0)}€ de IRPF.`,
    });
  }

  // 4) Donativos
  const FIRST_TIER_DONATION = 250;
  const alreadyDonated = input.donationsThisYear ?? 0;
  if (alreadyDonated < FIRST_TIER_DONATION) {
    const room = FIRST_TIER_DONATION - alreadyDonated;
    const saving = Math.round(room * 0.8 * 100) / 100;
    suggestions.push({
      id: 'donations-first-tier',
      category: 'DONATION',
      priority: 3,
      estimatedSaving: saving,
      title: `Dona hasta ${room}€ a entidad acogida Ley 49/2002`,
      description: `Deducción del 80% sobre los primeros 250€/año. Te devuelven ${saving.toFixed(0)}€.`,
    });
  }

  // 5) Cuotas RETA voluntarias
  if (input.projectedNetIncome > 40000) {
    suggestions.push({
      id: 'reta-voluntary',
      category: 'OTHER',
      priority: 3,
      estimatedSaving: Math.round(1500 * marginal * 100) / 100,
      title: 'Sube tu base de cotización RETA',
      description:
        'Aporta más a la Seguridad Social — deducible 100%, mejora tu jubilación y baja tu IRPF.',
    });
  }

  suggestions.sort((a, b) => b.estimatedSaving - a.estimatedSaving);
  const totalPotentialSaving = suggestions.reduce((a, s) => a + s.estimatedSaving, 0);

  return {
    marginalRate: marginal,
    suggestions,
    totalPotentialSaving: Math.round(totalPotentialSaving * 100) / 100,
  };
}

function monthsToYearEnd(iso: string): number {
  const year = parseInt(iso.slice(0, 4), 10);
  const month = parseInt(iso.slice(5, 7), 10);
  return Math.max(0, 12 - month);
}
