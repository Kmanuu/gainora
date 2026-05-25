// ============================================================================
// model184Service.ts — Modelo 184 AEAT (atribución de rentas)
// ============================================================================
// PLAN_MARATON ola 2.4 — Comunidades de bienes (CB) y sociedades civiles
// (SC) sin objeto mercantil tributan en régimen de atribución: NO pagan IS,
// imputan las rentas a sus comuneros/socios proporcionalmente al %
// participación. Modelo 184 ANUAL, plazo: febrero del año siguiente.
//
// Norma:
//   · Art. 86-90 LIRPF (régimen de atribución de rentas).
//   · Orden HAC/171/2024 (modelo 184 vigente).
//   · Manual Práctico IRPF cap. "Régimen de atribución".
//
// Solo aplica si tenant.taxRegime = CB_SC (cuando exista — ahora todavía
// es ENUM TaxRegime: NATIONAL | EU_INTRA | NON_EU; este servicio se prepara
// para cuando Manuel añada el régimen).
// ============================================================================

import { round2 } from './profitability.js';

export interface Partner {
  /** Identificador en Gainora */
  id: string;
  /** NIF del comunero/socio */
  taxId: string;
  /** Nombre completo */
  fullName: string;
  /** Porcentaje de participación (0..100) */
  sharePct: number;
}

export interface YearAggregate {
  /** Rendimientos netos de actividad económica (después de gastos) */
  economicActivityNet: number;
  /** Capital mobiliario neto (intereses, dividendos) */
  capitalMobiliarioNet: number;
  /** Ganancias patrimoniales netas */
  capitalGainsNet: number;
  /** Retenciones e ingresos a cuenta soportados por la entidad */
  withholdingsBorne: number;
}

export interface Model184Input {
  year: number;
  /** Datos de la CB/SC declarante */
  entity: {
    taxId: string;
    name: string;
  };
  partners: Partner[];
  aggregate: YearAggregate;
}

export interface PartnerImputation {
  partnerId: string;
  taxId: string;
  fullName: string;
  sharePct: number;
  imputedEconomicActivity: number;
  imputedCapitalMobiliario: number;
  imputedCapitalGains: number;
  imputedWithholdings: number;
  imputedTotal: number;
}

export interface Model184Output {
  year: number;
  entity: { taxId: string; name: string };
  imputations: PartnerImputation[];
  totalImputedEconomicActivity: number;
  totalImputedCapitalMobiliario: number;
  totalImputedCapitalGains: number;
  totalImputedWithholdings: number;
  /** Suma de todos los imputedTotal — debe coincidir con la suma del aggregate */
  totalImputed: number;
}

export class Model184ValidationError extends Error {}

/**
 * Valida que los porcentajes sumen 100 (±0.01 para tolerar redondeo).
 * Lanza Model184ValidationError si no cumple — el cálculo no es seguro
 * con porcentajes que no suman 100.
 */
export function validatePartnerShares(partners: Partner[]): void {
  if (partners.length === 0) {
    throw new Model184ValidationError('La CB/SC debe tener al menos un comunero/socio.');
  }
  for (const p of partners) {
    if (p.sharePct < 0 || p.sharePct > 100) {
      throw new Model184ValidationError(
        `El % de ${p.fullName} (${p.sharePct}) está fuera de rango 0..100.`,
      );
    }
  }
  const total = partners.reduce((s, p) => s + p.sharePct, 0);
  if (Math.abs(total - 100) > 0.01) {
    throw new Model184ValidationError(
      `Los porcentajes de los socios deben sumar 100 (suman ${total.toFixed(2)}).`,
    );
  }
}

function imputeAmount(amount: number, sharePct: number): number {
  return round2(amount * (sharePct / 100));
}

/**
 * Construye la imputación anual a cada socio según su % de participación.
 * Reparte económico, capital mobiliario, ganancias y retenciones.
 */
export function build184Summary(input: Model184Input): Model184Output {
  validatePartnerShares(input.partners);

  const imputations: PartnerImputation[] = input.partners.map((p) => {
    const imputedEconomicActivity = imputeAmount(input.aggregate.economicActivityNet, p.sharePct);
    const imputedCapitalMobiliario = imputeAmount(input.aggregate.capitalMobiliarioNet, p.sharePct);
    const imputedCapitalGains = imputeAmount(input.aggregate.capitalGainsNet, p.sharePct);
    const imputedWithholdings = imputeAmount(input.aggregate.withholdingsBorne, p.sharePct);
    return {
      partnerId: p.id,
      taxId: p.taxId,
      fullName: p.fullName,
      sharePct: p.sharePct,
      imputedEconomicActivity,
      imputedCapitalMobiliario,
      imputedCapitalGains,
      imputedWithholdings,
      imputedTotal: round2(
        imputedEconomicActivity + imputedCapitalMobiliario + imputedCapitalGains,
      ),
    };
  });

  return {
    year: input.year,
    entity: input.entity,
    imputations,
    totalImputedEconomicActivity: round2(
      imputations.reduce((s, i) => s + i.imputedEconomicActivity, 0),
    ),
    totalImputedCapitalMobiliario: round2(
      imputations.reduce((s, i) => s + i.imputedCapitalMobiliario, 0),
    ),
    totalImputedCapitalGains: round2(imputations.reduce((s, i) => s + i.imputedCapitalGains, 0)),
    totalImputedWithholdings: round2(imputations.reduce((s, i) => s + i.imputedWithholdings, 0)),
    totalImputed: round2(imputations.reduce((s, i) => s + i.imputedTotal, 0)),
  };
}
