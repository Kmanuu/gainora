// ============================================================================
// aeatFieldMapper.ts — Mapeo de casillas AEAT → datos calculados de Gainora
// ============================================================================
// PLAN_UNICIDAD Ola U2 — "Presento Contigo". Cuando el autónomo está en la
// sede AEAT rellenando el 303, la extensión navegador detecta qué casilla
// tiene el foco y pide a Gainora "dame el valor de la casilla 47". Esta
// función pura es el mapeo entre identificador AEAT y nuestro modelo.
//
// Las casillas oficiales AEAT del Modelo 303 son numéricas (01-95).
// Documentadas en la Orden HAC/1604/2013 y modificaciones posteriores.
// ============================================================================

import type { Model303Summary } from './model303Types.js';

export interface AeatField {
  /** Número oficial AEAT */
  fieldNumber: number;
  /** Etiqueta humana */
  label: string;
  /** Sección a la que pertenece */
  section:
    | 'regimen-general'
    | 'recargo-equivalencia'
    | 'inversion-pasivo'
    | 'liquidacion'
    | 'resultado';
  /** Valor calculado por Gainora (si aplica) */
  value: number | null;
  /** Cita normativa */
  reference: string;
  /** ¿Es obligatorio rellenarla? */
  required: boolean;
}

const FIELD_DEFINITIONS: Record<number, Omit<AeatField, 'value'>> = {
  // Régimen general - Operaciones interiores
  1: {
    fieldNumber: 1,
    label: 'Base imponible — IVA 4%',
    section: 'regimen-general',
    reference: 'Art. 91.Dos.1 LIVA',
    required: false,
  },
  2: {
    fieldNumber: 2,
    label: 'Tipo aplicable — IVA 4%',
    section: 'regimen-general',
    reference: 'Art. 91.Dos.1 LIVA',
    required: false,
  },
  3: {
    fieldNumber: 3,
    label: 'Cuota — IVA 4%',
    section: 'regimen-general',
    reference: 'Art. 91.Dos.1 LIVA',
    required: false,
  },
  4: {
    fieldNumber: 4,
    label: 'Base imponible — IVA 10%',
    section: 'regimen-general',
    reference: 'Art. 91.Uno LIVA',
    required: false,
  },
  5: {
    fieldNumber: 5,
    label: 'Tipo aplicable — IVA 10%',
    section: 'regimen-general',
    reference: 'Art. 91.Uno LIVA',
    required: false,
  },
  6: {
    fieldNumber: 6,
    label: 'Cuota — IVA 10%',
    section: 'regimen-general',
    reference: 'Art. 91.Uno LIVA',
    required: false,
  },
  7: {
    fieldNumber: 7,
    label: 'Base imponible — IVA 21%',
    section: 'regimen-general',
    reference: 'Art. 90 LIVA',
    required: true,
  },
  8: {
    fieldNumber: 8,
    label: 'Tipo aplicable — IVA 21%',
    section: 'regimen-general',
    reference: 'Art. 90 LIVA',
    required: true,
  },
  9: {
    fieldNumber: 9,
    label: 'Cuota — IVA 21%',
    section: 'regimen-general',
    reference: 'Art. 90 LIVA',
    required: true,
  },
  // Recargo equivalencia
  16: {
    fieldNumber: 16,
    label: 'Base recargo equivalencia 0,5%',
    section: 'recargo-equivalencia',
    reference: 'Art. 161 LIVA',
    required: false,
  },
  19: {
    fieldNumber: 19,
    label: 'Base recargo equivalencia 1,4%',
    section: 'recargo-equivalencia',
    reference: 'Art. 161 LIVA',
    required: false,
  },
  22: {
    fieldNumber: 22,
    label: 'Base recargo equivalencia 5,2%',
    section: 'recargo-equivalencia',
    reference: 'Art. 161 LIVA',
    required: false,
  },
  // IVA soportado deducible
  28: {
    fieldNumber: 28,
    label: 'Base IVA soportado deducible — operaciones interiores',
    section: 'liquidacion',
    reference: 'Art. 92-99 LIVA',
    required: true,
  },
  29: {
    fieldNumber: 29,
    label: 'Cuota IVA soportado deducible — operaciones interiores',
    section: 'liquidacion',
    reference: 'Art. 92-99 LIVA',
    required: true,
  },
  30: {
    fieldNumber: 30,
    label: 'Base IVA soportado — bienes de inversión',
    section: 'liquidacion',
    reference: 'Art. 107-110 LIVA (regularización inversiones)',
    required: false,
  },
  31: {
    fieldNumber: 31,
    label: 'Cuota IVA soportado — bienes de inversión',
    section: 'liquidacion',
    reference: 'Art. 107-110 LIVA',
    required: false,
  },
  // Operaciones intracomunitarias adquiridas
  36: {
    fieldNumber: 36,
    label: 'Base adquisiciones intracomunitarias',
    section: 'liquidacion',
    reference: 'Art. 13-15 LIVA',
    required: false,
  },
  37: {
    fieldNumber: 37,
    label: 'Cuota adquisiciones intracomunitarias',
    section: 'liquidacion',
    reference: 'Art. 13-15 LIVA',
    required: false,
  },
  // Suma cuotas
  46: {
    fieldNumber: 46,
    label: 'Total IVA devengado',
    section: 'liquidacion',
    reference: 'suma casillas 03+06+09+11+13+...',
    required: true,
  },
  47: {
    fieldNumber: 47,
    label: 'Total IVA deducible',
    section: 'liquidacion',
    reference: 'suma casillas 29+31+33+35+37+39+41+43+45',
    required: true,
  },
  // Resultado liquidación
  64: {
    fieldNumber: 64,
    label: 'Suma de resultados — régimen general',
    section: 'resultado',
    reference: '46 - 47',
    required: true,
  },
  66: {
    fieldNumber: 66,
    label: 'Atribuible a Administración del Estado (100%)',
    section: 'resultado',
    reference: 'casilla 64',
    required: true,
  },
  67: {
    fieldNumber: 67,
    label: 'Cuotas a compensar de periodos anteriores',
    section: 'resultado',
    reference: 'Art. 99.Cinco LIVA',
    required: false,
  },
  69: {
    fieldNumber: 69,
    label: 'Resultado (66 - 67)',
    section: 'resultado',
    reference: 'liquidación final',
    required: true,
  },
  71: {
    fieldNumber: 71,
    label: 'Resultado a ingresar',
    section: 'resultado',
    reference: 'si 69 > 0',
    required: false,
  },
  72: {
    fieldNumber: 72,
    label: 'A compensar en periodos siguientes',
    section: 'resultado',
    reference: 'si 69 < 0 (modo trimestral)',
    required: false,
  },
};

/**
 * Devuelve la definición + valor calculado de una casilla AEAT del 303.
 */
export function getFieldValue(fieldNumber: number, summary: Model303Summary): AeatField | null {
  const def = FIELD_DEFINITIONS[fieldNumber];
  if (!def) return null;

  const value = computeFieldValue(fieldNumber, summary);
  return { ...def, value };
}

/**
 * Lista todas las casillas con valores calculados, agrupadas por sección.
 */
export function listAllFields(summary: Model303Summary): AeatField[] {
  return Object.keys(FIELD_DEFINITIONS)
    .map((k) => getFieldValue(Number(k), summary)!)
    .sort((a, b) => a.fieldNumber - b.fieldNumber);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function computeFieldValue(field: number, s: Model303Summary): number | null {
  switch (field) {
    case 1:
      return round2(s.bases.rate4);
    case 2:
      return s.bases.rate4 > 0 ? 4 : null;
    case 3:
      return round2(s.cuotas.rate4);
    case 4:
      return round2(s.bases.rate10);
    case 5:
      return s.bases.rate10 > 0 ? 10 : null;
    case 6:
      return round2(s.cuotas.rate10);
    case 7:
      return round2(s.bases.rate21);
    case 8:
      return s.bases.rate21 > 0 ? 21 : null;
    case 9:
      return round2(s.cuotas.rate21);
    case 16:
      return round2(s.surchargeBases.rate0_5);
    case 19:
      return round2(s.surchargeBases.rate1_4);
    case 22:
      return round2(s.surchargeBases.rate5_2);
    case 28:
      return round2(s.deductible.interiorBase);
    case 29:
      return round2(s.deductible.interiorQuota);
    case 30:
      return round2(s.deductible.investmentBase);
    case 31:
      return round2(s.deductible.investmentQuota);
    case 36:
      return round2(s.intracomBase);
    case 37:
      return round2(s.intracomQuota);
    case 46:
      return round2(s.totalDevengado);
    case 47:
      return round2(s.totalDeducible);
    case 64:
      return round2(s.totalDevengado - s.totalDeducible);
    case 66:
      return round2(s.totalDevengado - s.totalDeducible);
    case 67:
      return round2(s.compensacionAnterior);
    case 69:
      return round2(s.totalDevengado - s.totalDeducible - s.compensacionAnterior);
    case 71: {
      const liquidacion = s.totalDevengado - s.totalDeducible - s.compensacionAnterior;
      return liquidacion > 0 ? round2(liquidacion) : null;
    }
    case 72: {
      const liquidacion = s.totalDevengado - s.totalDeducible - s.compensacionAnterior;
      return liquidacion < 0 ? round2(-liquidacion) : null;
    }
    default:
      return null;
  }
}
