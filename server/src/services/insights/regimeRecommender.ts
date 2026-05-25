// ============================================================================
// regimeRecommender.ts — Recomendador de régimen fiscal óptimo
// ============================================================================
// PLAN_DISENO_FRONT B2 — Elena E11. Para un autónomo concreto, ¿qué
// régimen le conviene más?
//
//   - Estimación Directa Simplificada (default — la mayoría).
//   - Estimación Directa Normal (>600k facturación o renuncia).
//   - Módulos (sólo ciertas actividades — comercio, hostelería, taxi).
//   - Recargo Equivalencia (sólo comercio minorista).
//
// Función pura: dado perfil + actividad, devuelve recomendación con razones.
// ============================================================================

export type Regime =
  | 'estimacion-directa-simplificada'
  | 'estimacion-directa-normal'
  | 'modulos'
  | 'recargo-equivalencia';

export interface RegimeInput {
  /** Facturación anual estimada (€) */
  annualRevenue: number;
  /** % margen estimado (neto/bruto, 0-100) */
  marginPct: number;
  /** CNAE 4 dígitos del autónomo */
  cnaeCode: string;
  /** Tipo de actividad principal */
  activityType:
    | 'servicios-profesionales' // 69-75 (asesoría, consultoría, etc)
    | 'comercio-minorista' // 47
    | 'hosteleria' // 55-56
    | 'transporte-taxi' // 49.32 / 49.39
    | 'reparaciones' // 95
    | 'otros';
  /** Si vende a consumidores finales o solo a empresas */
  sellsToConsumers: boolean;
  /** Si tiene empleados */
  hasEmployees: boolean;
  /** Si quiere deducir gastos reales (vs forfait modular) */
  wantsRealExpenseDeduction: boolean;
}

export interface RegimeRecommendation {
  recommended: Regime;
  /** Score 0-100 */
  confidence: number;
  /** Razones a favor */
  pros: string[];
  /** Contras a considerar */
  cons: string[];
  /** Otros regímenes que también encajan */
  alternatives: Array<{ regime: Regime; whyConsider: string }>;
  /** Cita normativa relevante */
  reference: string;
}

const MODULOS_ELIGIBLE_CNAE = [
  '47', // comercio minorista
  '55', // hostelería alojamiento
  '56', // hostelería comida
  '49.32',
  '49.39',
  '95',
];

function isModulosEligible(cnaeCode: string): boolean {
  return MODULOS_ELIGIBLE_CNAE.some((c) => cnaeCode.startsWith(c));
}

export function recommendRegime(input: RegimeInput): RegimeRecommendation {
  const alternatives: Array<{ regime: Regime; whyConsider: string }> = [];

  // CASO 1: Comercio minorista vendiendo a consumidores
  if (
    input.activityType === 'comercio-minorista' &&
    input.sellsToConsumers &&
    !input.hasEmployees
  ) {
    return {
      recommended: 'recargo-equivalencia',
      confidence: 90,
      pros: [
        'Régimen automático para comercio minorista: SIN obligación de presentar 303 ni libro registro IVA.',
        'Tu proveedor te cobra recargo (5,2% para 21%, 1,4% para 10%, 0,5% para 4%) pero TÚ no haces declaraciones de IVA.',
        'Tributación muy simple en estimación directa simplificada para IRPF.',
      ],
      cons: [
        'Pagas recargo en TODAS tus compras (encarece compras).',
        'Si compras a empresas extranjeras (intracom), pierdes la simplicidad.',
      ],
      alternatives: isModulosEligible(input.cnaeCode)
        ? [
            {
              regime: 'modulos',
              whyConsider: 'Si tu margen real supera el módulo, módulos te conviene más.',
            },
          ]
        : [],
      reference: 'Art. 148-163 LIVA — recargo de equivalencia minoristas',
    };
  }

  // CASO 2: Actividad elegible para módulos
  if (
    isModulosEligible(input.cnaeCode) &&
    input.annualRevenue < 250000 &&
    !input.wantsRealExpenseDeduction
  ) {
    alternatives.push({
      regime: 'estimacion-directa-simplificada',
      whyConsider:
        'Si tus gastos REALES son altos, deduces más en estimación directa que en módulos.',
    });
    return {
      recommended: 'modulos',
      confidence: 70,
      pros: [
        'Tributación por parámetros fijos (m², empleados, kWh) — no por ingresos reales.',
        'Sin obligación de libro registro detallado.',
        'Útil si tu margen real es alto.',
      ],
      cons: [
        'NO deduces gastos reales — pierdes la deducción si tienes inversiones grandes.',
        'Renunciar a módulos te ata a estimación directa 3 años mínimo.',
        'Limitaciones de facturación (250k anuales generales).',
      ],
      alternatives,
      reference: 'Art. 31 LIRPF — régimen de estimación objetiva',
    };
  }

  // CASO 3: Estimación directa NORMAL (>600k facturación o quiere control completo)
  if (input.annualRevenue > 600000 || input.hasEmployees) {
    return {
      recommended: 'estimacion-directa-normal',
      confidence: 80,
      pros: [
        'Obligado por norma si facturas >600.000€ o tienes empleados.',
        'Deducción completa de TODOS los gastos reales.',
        'Contabilidad ajustada al PGC.',
      ],
      cons: [
        'Más obligaciones formales (libros contables, balance).',
        'Mayor complejidad y coste de asesoría.',
      ],
      alternatives: [],
      reference: 'Art. 28-30 LIRPF — estimación directa normal',
    };
  }

  // DEFAULT: Estimación Directa Simplificada (el 80% de autónomos)
  return {
    recommended: 'estimacion-directa-simplificada',
    confidence: 85,
    pros: [
      'Régimen estándar para autónomos profesionales y servicios.',
      'Deduces gastos REALES (no forfait).',
      'Provisión por insolvencias 5% del rendimiento (simplificación).',
      'Sin obligación de PGC completo.',
    ],
    cons: [
      'Más papeleo que módulos (libro registro IVA, libro de bienes de inversión).',
      'Si tu margen es muy alto, módulos podría tributar menos.',
    ],
    alternatives: isModulosEligible(input.cnaeCode)
      ? [
          {
            regime: 'modulos',
            whyConsider:
              'Para actividad ' +
              input.activityType +
              ', módulos podría darte menor tributación si tu margen real es alto.',
          },
        ]
      : [],
    reference: 'Art. 30 LIRPF — estimación directa simplificada',
  };
}
