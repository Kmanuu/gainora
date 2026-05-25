// ============================================================================
// model303Types.ts — Tipos compartidos para el mapeo AEAT del Modelo 303
// ============================================================================
// PLAN_UNICIDAD Ola U2 — interfaz común que el orquestador del 303 alimenta
// al fieldMapper. Mantiene el contrato estable independientemente de cómo
// se calculen los valores internos.
// ============================================================================

export interface Model303Bases {
  /** Base imponible operaciones al 4% */
  rate4: number;
  /** Base imponible operaciones al 10% */
  rate10: number;
  /** Base imponible operaciones al 21% */
  rate21: number;
}

export interface Model303Cuotas {
  rate4: number;
  rate10: number;
  rate21: number;
}

export interface Model303SurchargeBases {
  rate0_5: number;
  rate1_4: number;
  rate5_2: number;
}

export interface Model303Deductible {
  /** Base imponible IVA soportado interior */
  interiorBase: number;
  /** Cuota IVA soportado interior */
  interiorQuota: number;
  /** Base bienes de inversión */
  investmentBase: number;
  /** Cuota bienes de inversión */
  investmentQuota: number;
}

export interface Model303Summary {
  year: number;
  quarter: 1 | 2 | 3 | 4;
  bases: Model303Bases;
  cuotas: Model303Cuotas;
  surchargeBases: Model303SurchargeBases;
  deductible: Model303Deductible;
  intracomBase: number;
  intracomQuota: number;
  totalDevengado: number;
  totalDeducible: number;
  compensacionAnterior: number;
}
