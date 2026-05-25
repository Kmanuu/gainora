// ============================================================================
// model111Service.ts — Modelo 111 AEAT (retenciones e ingresos a cuenta IRPF)
// ============================================================================
// PLAN_MARATON ola 2.2 — Elena exige cobertura de retenciones para autónomos
// con subcontratas o empleados. El 111 declara TRIMESTRALMENTE las retenciones
// que el autónomo HA PRACTICADO a terceros (subcontratistas profesionales,
// empleados, ponentes de cursos, premios). Plazo: 20 abril/julio/octubre/enero.
//
// Norma:
//   · Art. 99 LIRPF (retención rendimientos del trabajo).
//   · Art. 101 LIRPF (retención rendimientos actividades profesionales).
//   · Orden HFP/1922/2023 (modelo 111 vigente).
//   · Manual Práctico IRPF cap. "Obligaciones del retenedor".
//
// IMPORTANTE: este módulo NO toca Prisma. Recibe los datos agregados como
// argumentos. El controller hace el fetch (cuando exista el schema change
// para registrar retenciones practicadas) y delega aquí.
// ============================================================================

import { round2 } from './profitability.js';

// ---------------------------------------------------------------------------
// Tipos de perceptor
// ---------------------------------------------------------------------------

/**
 * Categoría del perceptor de la retención. Cada una mapea a las casillas
 * 01..30 del modelo 111 oficial.
 */
export type Model111PayeeKind =
  /** Rendimientos del trabajo (nóminas regulares) */
  | 'EMPLOYEE'
  /** Rendimientos del trabajo (atrasos de años anteriores) */
  | 'EMPLOYEE_BACK_PAY'
  /** Profesionales en estimación directa (Art. 101 LIRPF, normalmente 15%) */
  | 'PROFESSIONAL'
  /** Profesionales — atrasos */
  | 'PROFESSIONAL_BACK_PAY'
  /** Profesionales por cursos, conferencias, seminarios (Art. 101.4 LIRPF, 15%) */
  | 'COURSE'
  /** Premios literarios, artísticos o científicos (19%) */
  | 'AWARD'
  /** Ganancias patrimoniales — aprovechamiento forestal (19%) */
  | 'FORESTRY';

export interface Model111Item {
  kind: Model111PayeeKind;
  /** Base de retención (importe sobre el que se aplica la retención) */
  base: number;
  /** Importe de la retención practicada */
  withholding: number;
  /** Identificador del perceptor — para conteo y trazabilidad */
  payeeId: string;
}

export interface Model111Input {
  year: number;
  quarter: 1 | 2 | 3 | 4;
  items: Model111Item[];
}

// ---------------------------------------------------------------------------
// Salida — mapping directo a casillas del modelo
// ---------------------------------------------------------------------------

export interface Model111CategoryTotals {
  /** Nº de perceptores distintos */
  recipientCount: number;
  /** Suma de bases */
  baseTotal: number;
  /** Suma de retenciones */
  withholdingTotal: number;
}

export interface Model111Output {
  year: number;
  quarter: 1 | 2 | 3 | 4;
  /** Casillas 01-03: rendimientos trabajo */
  employees: Model111CategoryTotals;
  /** Casillas 04-06: rendimientos trabajo atrasos */
  employeesBackPay: Model111CategoryTotals;
  /** Casillas 07-09: profesionales */
  professionals: Model111CategoryTotals;
  /** Casillas 10-12: profesionales atrasos */
  professionalsBackPay: Model111CategoryTotals;
  /** Casillas 13-15: cursos, conferencias */
  courses: Model111CategoryTotals;
  /** Casillas 16-18: premios */
  awards: Model111CategoryTotals;
  /** Casillas 19-21: ganancias aprov. forestales */
  forestry: Model111CategoryTotals;
  /** Casilla 28: TOTAL retenciones e ingresos a cuenta a ingresar */
  totalToPay: number;
}

// ---------------------------------------------------------------------------
// Cálculo
// ---------------------------------------------------------------------------

function emptyCategory(): Model111CategoryTotals {
  return { recipientCount: 0, baseTotal: 0, withholdingTotal: 0 };
}

function aggregate(items: Model111Item[]): Model111CategoryTotals {
  const payees = new Set<string>();
  let baseTotal = 0;
  let withholdingTotal = 0;
  for (const it of items) {
    payees.add(it.payeeId);
    baseTotal += it.base;
    withholdingTotal += it.withholding;
  }
  return {
    recipientCount: payees.size,
    baseTotal: round2(baseTotal),
    withholdingTotal: round2(withholdingTotal),
  };
}

/**
 * Construye el resumen del modelo 111 a partir de las retenciones practicadas
 * en el trimestre. Cada item incluye su categoría — esta función las agrupa
 * y suma a las casillas correspondientes.
 *
 * NO valida la coherencia entre base × tipo y withholding — se asume que
 * el caller (controller) ha validado. La validación corresponde a la capa
 * de input, no a la de cálculo agregado.
 */
export function build111Summary(input: Model111Input): Model111Output {
  const byKind: Record<Model111PayeeKind, Model111Item[]> = {
    EMPLOYEE: [],
    EMPLOYEE_BACK_PAY: [],
    PROFESSIONAL: [],
    PROFESSIONAL_BACK_PAY: [],
    COURSE: [],
    AWARD: [],
    FORESTRY: [],
  };
  for (const item of input.items) {
    byKind[item.kind].push(item);
  }

  const employees = aggregate(byKind.EMPLOYEE);
  const employeesBackPay = aggregate(byKind.EMPLOYEE_BACK_PAY);
  const professionals = aggregate(byKind.PROFESSIONAL);
  const professionalsBackPay = aggregate(byKind.PROFESSIONAL_BACK_PAY);
  const courses = aggregate(byKind.COURSE);
  const awards = aggregate(byKind.AWARD);
  const forestry = aggregate(byKind.FORESTRY);

  const totalToPay = round2(
    employees.withholdingTotal +
      employeesBackPay.withholdingTotal +
      professionals.withholdingTotal +
      professionalsBackPay.withholdingTotal +
      courses.withholdingTotal +
      awards.withholdingTotal +
      forestry.withholdingTotal,
  );

  return {
    year: input.year,
    quarter: input.quarter,
    employees,
    employeesBackPay,
    professionals,
    professionalsBackPay,
    courses,
    awards,
    forestry,
    totalToPay,
  };
}

/**
 * Indica si el tenant tiene obligación de presentar 111 este trimestre.
 * Si no hay retenciones practicadas, NO hay obligación (modelo en cero
 * no es obligatorio salvo que se haya presentado positivo en otro Q del
 * mismo ejercicio — heurística orientativa, no sustituye al asesor).
 */
export function shouldPresent111(output: Model111Output): boolean {
  return output.totalToPay > 0;
}

/**
 * Helper: tipo de retención canónico para profesionales por defecto.
 * Source of truth para tooltips y para el helper de input.
 */
export const PROFESSIONAL_WITHHOLDING_RATE = 0.15;
export const PROFESSIONAL_NEW_WITHHOLDING_RATE = 0.07;
export const COURSE_WITHHOLDING_RATE = 0.15;
export const AWARD_WITHHOLDING_RATE = 0.19;
export const FORESTRY_WITHHOLDING_RATE = 0.19;
