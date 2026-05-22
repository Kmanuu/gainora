// ============================================================================
// taxSummaryService.ts — Cálculo puro del resumen fiscal trimestral (303 + 130)
// ============================================================================
// Pensado para autónomos en España. Genera los números base de:
//   · Modelo 303 (IVA): IVA repercutido − IVA soportado
//   · Modelo 130 (IRPF pago fraccionado): acumulativo desde 1 enero
//
// IMPORTANTE: este módulo NO toca Prisma. Recibe los datos ya cargados como
// argumentos y devuelve los cálculos. Esto permite testear cada caso AEAT sin
// montar una base de datos.
//
// El controller (dashboard.controller.ts) hace el fetch y delega aquí.
// ============================================================================

import { round2 } from './profitability.js';

// ---------------------------------------------------------------------------
// Tipos de entrada
// ---------------------------------------------------------------------------

export type TaxCriterion = 'ACCRUAL' | 'CASH';
export type TaxRegime = 'NATIONAL' | 'EU_INTRA' | 'NON_EU';
export type CostFrequency = 'MONTHLY' | 'QUARTERLY' | 'YEARLY';

/** Estados de Invoice que el cálculo considera. VOIDED siempre se descarta;
 *  ACCRUAL solo incluye ISSUED/PAID; CASH itera todo lo no-VOIDED y prorratea
 *  por cobros del periodo. */
export type InvoiceStatus =
  | 'DRAFT'
  | 'ISSUED'
  | 'PAID'
  | 'VOIDED'
  | 'RECTIFIED'
  | 'RECTIFYING'
  | string;

export interface InvoiceLineInput {
  vatRate: number;
  lineNet: number;
  surchargeRate: number;
  lineSurcharge: number;
}

export interface TransactionInput {
  paidAt: Date;
  amount: number;
}

export interface InvoiceInput {
  status: InvoiceStatus;
  issueDate: Date;
  subtotalNet: number;
  totalVat: number;
  totalIrpf: number;
  totalGross: number;
  lines: InvoiceLineInput[];
  taxRegime: TaxRegime;
  /** Solo necesario en modo CASH. En ACCRUAL se ignora. */
  transactions?: TransactionInput[];
  /** Fecha efectiva de aplicación al 303 — si se omite, se usa issueDate.
   *  Para rectificativas con motivo MATERIAL_ERROR, el controller pone aquí
   *  el issueDate de la factura ORIGINAL (RD 1619/2012 Art. 15.1). Para los
   *  demás motivos, se aplica al Q en que se emite la rectificativa. */
  appliedAt?: Date;
}

/** VAT por defecto cuando un FixedCost se creó antes de la migración
 *  `add_vat_rate_to_fixed_cost` (2026-05-21) y no tenía `vatRate`.
 *  Los gastos nuevos llevan su `vatRate` explícito. */
export const FIXED_VAT_DEFAULT = 21;

export interface FixedCostInput {
  amount: number;
  /** Tipo de IVA del gasto (21/10/4/0). Si se omite, se usa FIXED_VAT_DEFAULT
   *  por compat retroactiva. */
  vatRate?: number;
  frequency: CostFrequency;
  isInvestment: boolean;
  isActive: boolean;
}

export interface VariableCostInput {
  amount: number;
  quantity?: number;
  vatRate?: number;
  priceIncludesVat: boolean;
  isInvestment: boolean;
  date: Date;
}

// ---------------------------------------------------------------------------
// Tipos intermedios (resultado de las agregaciones por periodo)
// ---------------------------------------------------------------------------

export interface PeriodIncome {
  count: number;
  net: number;
  vat: number;
  irpf: number;
  surcharge: number;
  /** Total de IVA agrupado por tipo (compat). Mezcla operaciones nacionales,
   *  intracomunitarias y exportación. Para el 303 oficial usar los buckets
   *  separados de abajo. */
  byVatRate: Map<string, { base: number; vat: number }>;
  /** Operaciones interiores corrientes (régimen general, sin recargo).
   *  Casillas 01-09 del 303. */
  domesticByVatRate: Map<string, { base: number; vat: number }>;
  /** Operaciones con recargo de equivalencia. Casillas 16-21. */
  surchargeByRate: Map<string, { base: number; surcharge: number }>;
  /** Entregas intracomunitarias (UE). Casillas 59-60 del 303. */
  intraCommunityNet: number;
  intraCommunityVat: number;
  /** Exportaciones a tercer país. Informativo (no van al 303 estándar). */
  exportNet: number;
}

export interface PeriodDeductibles {
  fixedCurrNet: number;
  fixedCurrVat: number;
  fixedInvNet: number;
  fixedInvVat: number;
  varCurrNet: number;
  varCurrVat: number;
  varInvNet: number;
  varInvVat: number;
}

// ---------------------------------------------------------------------------
// Tipo de salida final (mismo shape que el controller publicaba antes)
// ---------------------------------------------------------------------------

export interface TaxSummaryData {
  period: { year: number; quarter: number; from: string; to: string; label: string };
  criterion: TaxCriterion;
  invoices: {
    count: number;
    totalNet: number;
    totalVat: number;
    totalIrpf: number;
    totalGross: number;
    byVatRate: { rate: number; base: number; vat: number }[];
    domesticByVatRate: { rate: number; base: number; vat: number }[];
    surchargeByRate: { rate: number; base: number; surcharge: number }[];
    intraCommunity: { base: number; vat: number };
    exportNet: number;
    totalSurcharge: number;
  };
  deductibleExpenses: {
    fixedNet: number;
    fixedVat: number;
    varNet: number;
    varVat: number;
    totalNet: number;
    totalVat: number;
    currentNet: number;
    currentVat: number;
    investmentNet: number;
    investmentVat: number;
  };
  model303: {
    vatRepercutido: number;
    vatSoportado: number;
    /** Casilla 67 — saldo a compensar arrastrado del Q anterior que se ha
     *  aplicado en este Q. */
    compensationApplied: number;
    /** Casilla 71 — resultado de la liquidación. */
    result: number;
    /** Saldo a compensar que pasa al siguiente Q. */
    carryForwardCompensation: number;
    status: 'TO_PAY' | 'TO_COMPENSATE';
  };
  model130: {
    grossProfit: number;
    irpfRetenido: number;
    ytdNet: number;
    ytdDeductibleNet: number;
    ytdProfit: number;
    ytdIrpfRetenido: number;
    previousPayments: number;
    previousPaymentsOverridden: boolean;
    estimate: number;
    mayBeExempt: boolean;
    /** Sobre qué base se calculó mayBeExempt: PREV_YEAR es el cálculo correcto
     *  (Art. 109.2 RIRPF); CURRENT_QUARTER_APPROX es fallback cuando no hay
     *  datos del año anterior (autónomo nuevo o primer año en Gainora). */
    mayBeExemptBasis: 'PREV_YEAR' | 'CURRENT_QUARTER_APPROX';
  };
  monthsBreakdown: { month: number; label: string; net: number; vat: number }[];
}

// ---------------------------------------------------------------------------
// Helpers temporales
// ---------------------------------------------------------------------------

export function monthsInRangeUtc(from: Date, to: Date): number {
  return (
    (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + (to.getUTCMonth() - from.getUTCMonth())
  );
}

const MONTH_LABELS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

// ---------------------------------------------------------------------------
// computeIncome — agregación de facturas en un rango
// ---------------------------------------------------------------------------
//
// ACCRUAL: incluye Invoices con status ISSUED o PAID cuyo issueDate ∈ [from,to).
// CASH:    incluye TODAS las Invoices no VOIDED y las prorratea por la fracción
//          cobrada dentro del rango (transactions.paidAt ∈ [from,to)).

export function computeIncome(
  invoices: InvoiceInput[],
  criterion: TaxCriterion,
  from: Date,
  to: Date,
): PeriodIncome {
  const out: PeriodIncome = {
    count: 0,
    net: 0,
    vat: 0,
    irpf: 0,
    surcharge: 0,
    byVatRate: new Map(),
    domesticByVatRate: new Map(),
    surchargeByRate: new Map(),
    intraCommunityNet: 0,
    intraCommunityVat: 0,
    exportNet: 0,
  };

  function pushLine(line: InvoiceLineInput, fraction: number, regime: TaxRegime) {
    const lineNet = line.lineNet * fraction;
    const lineVat = lineNet * (line.vatRate / 100);
    const lineSurc = line.lineSurcharge * fraction;

    const k = String(line.vatRate);
    const cur = out.byVatRate.get(k) ?? { base: 0, vat: 0 };
    cur.base += lineNet;
    cur.vat += lineVat;
    out.byVatRate.set(k, cur);

    if (regime === 'NATIONAL') {
      const dom = out.domesticByVatRate.get(k) ?? { base: 0, vat: 0 };
      dom.base += lineNet;
      dom.vat += lineVat;
      out.domesticByVatRate.set(k, dom);

      if (line.surchargeRate > 0) {
        const sk = String(line.surchargeRate);
        const sb = out.surchargeByRate.get(sk) ?? { base: 0, surcharge: 0 };
        sb.base += lineNet;
        sb.surcharge += lineSurc;
        out.surchargeByRate.set(sk, sb);
        out.surcharge += lineSurc;
      }
    } else if (regime === 'EU_INTRA') {
      out.intraCommunityNet += lineNet;
      out.intraCommunityVat += lineVat;
    } else {
      out.exportNet += lineNet;
    }
  }

  if (criterion === 'CASH') {
    for (const inv of invoices) {
      if (inv.status === 'VOIDED') continue;
      const totalGross = inv.totalGross;
      if (totalGross === 0) continue;
      const txs = inv.transactions ?? [];
      const paidInPeriod = txs
        .filter((t) => {
          const d = new Date(t.paidAt);
          return d >= from && d < to;
        })
        .reduce((s, t) => s + t.amount, 0);
      if (paidInPeriod === 0) continue;
      const fraction = paidInPeriod / totalGross;
      const regime = inv.taxRegime;
      out.count += 1;
      out.net += inv.subtotalNet * fraction;
      out.vat += inv.totalVat * fraction;
      out.irpf += inv.totalIrpf * fraction;
      for (const line of inv.lines) {
        pushLine(line, fraction, regime);
      }
    }
  } else {
    for (const inv of invoices) {
      if (inv.status !== 'ISSUED' && inv.status !== 'PAID') continue;
      // Para rectificativas por error material el controller pasa appliedAt =
      // issueDate de la original (RD 1619/2012 Art. 15.1). Para todas las
      // demás facturas (incluidas rectificativas por descuento/devolución)
      // appliedAt es undefined y caemos a issueDate.
      const effectiveDate = inv.appliedAt ?? inv.issueDate;
      if (effectiveDate < from || effectiveDate >= to) continue;
      out.count += 1;
      out.net += inv.subtotalNet;
      out.vat += inv.totalVat;
      out.irpf += inv.totalIrpf;
      for (const line of inv.lines) {
        pushLine(line, 1, inv.taxRegime);
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// computeDeductibles — gastos deducibles, separando corriente vs inversión
// ---------------------------------------------------------------------------
//
// FixedCost se prorratea por nº de meses cubiertos en [from, to). El IVA se
// toma del `vatRate` del propio gasto (21/10/4/0) — si no lo tiene se asume
// FIXED_VAT_DEFAULT (21) por compat con gastos pre-migración. VariableCost
// respeta el vatRate y la flag priceIncludesVat.

export function computeDeductibles(
  fixedCosts: FixedCostInput[],
  varCosts: VariableCostInput[],
  from: Date,
  to: Date,
): PeriodDeductibles {
  const months = Math.max(0, monthsInRangeUtc(from, to));
  const out: PeriodDeductibles = {
    fixedCurrNet: 0,
    fixedCurrVat: 0,
    fixedInvNet: 0,
    fixedInvVat: 0,
    varCurrNet: 0,
    varCurrVat: 0,
    varInvNet: 0,
    varInvVat: 0,
  };

  for (const fc of fixedCosts) {
    if (!fc.isActive) continue;
    const amountWithVat = fc.amount;
    const vatRate = fc.vatRate ?? FIXED_VAT_DEFAULT;
    const factor = 1 + vatRate / 100;
    const netOcc = amountWithVat / factor;
    const vatOcc = amountWithVat - netOcc;
    let mult = 0;
    if (fc.frequency === 'MONTHLY') mult = months;
    else if (fc.frequency === 'QUARTERLY') mult = months / 3;
    else if (fc.frequency === 'YEARLY') mult = months / 12;
    const n = netOcc * mult;
    const v = vatOcc * mult;
    if (fc.isInvestment) {
      out.fixedInvNet += n;
      out.fixedInvVat += v;
    } else {
      out.fixedCurrNet += n;
      out.fixedCurrVat += v;
    }
  }

  for (const vc of varCosts) {
    if (vc.date < from || vc.date >= to) continue;
    const total = vc.amount * (vc.quantity ?? 1);
    const vatRate = vc.vatRate ?? 0;
    const factor = 1 + vatRate / 100;
    const net = vc.priceIncludesVat ? total / factor : total;
    const vat = vc.priceIncludesVat ? total - net : (total * vatRate) / 100;
    if (vc.isInvestment) {
      out.varInvNet += net;
      out.varInvVat += vat;
    } else {
      out.varCurrNet += net;
      out.varCurrVat += vat;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// compute303 — resultado del modelo 303 a partir de income + deductibles
// ---------------------------------------------------------------------------
//
// Fórmula AEAT (casilla 71 del 303, "Resultado de la liquidación"):
//   resultado = IVA repercutido − IVA soportado − cuotas a compensar
//                                                  ^^^^^^^^^^^^^^^^^
//                                                  (casilla 67/110)
//
// La casilla 67 arrastra el SALDO A COMPENSAR del periodo anterior cuando ese
// salió negativo y el autónomo no solicitó devolución. Se acumula trimestre
// a trimestre hasta que se compensa todo o el contribuyente solicita la
// devolución en la última declaración del año.
//
// Cierra Hallazgo #3 del audit del 2026-05-21. Antes de esta PR el resultado
// no contemplaba la casilla 67, infravalorando el resultado a ingresar cuando
// el contribuyente tenía remanente a compensar.

export interface Compute303Input {
  income: PeriodIncome;
  deductibles: PeriodDeductibles;
  /** Saldo a compensar arrastrado del periodo anterior. Positivo siempre
   *  (representa una cantidad a deducir del resultado). Default 0. */
  compensationFromPrevious?: number;
}

export interface Compute303Result {
  vatRepercutido: number;
  vatSoportado: number;
  /** Casilla 67 — cuotas a compensar arrastradas que se han aplicado. */
  compensationApplied: number;
  /** Casilla 71 — resultado de la liquidación. >0 = ingresar; <0 = pasa a
   *  compensar siguiente trimestre. */
  result: number;
  /** Saldo a compensar que queda para el siguiente trimestre. ≥0. Si el
   *  resultado es >0 (a ingresar), este saldo es 0. Si <0, se acumula. */
  carryForwardCompensation: number;
  status: 'TO_PAY' | 'TO_COMPENSATE';
}

export function compute303(
  incomeOrInput: PeriodIncome | Compute303Input,
  deductibles?: PeriodDeductibles,
): Compute303Result {
  // Compat retroactiva: la signatura antigua era compute303(income, deductibles).
  // La nueva es compute303({ income, deductibles, compensationFromPrevious }).
  const input: Compute303Input =
    'income' in incomeOrInput && 'deductibles' in incomeOrInput
      ? (incomeOrInput as Compute303Input)
      : { income: incomeOrInput as PeriodIncome, deductibles: deductibles! };

  const vatRepercutido = input.income.vat;
  const vatSoportado =
    input.deductibles.fixedCurrVat +
    input.deductibles.fixedInvVat +
    input.deductibles.varCurrVat +
    input.deductibles.varInvVat;
  const prevCompensation = Math.max(0, input.compensationFromPrevious ?? 0);
  const beforeCompensation = vatRepercutido - vatSoportado;

  // Si el resultado pre-compensación es positivo, aplicamos hasta esa cantidad
  // de la compensación arrastrada — no más (no puede generar saldo negativo).
  // Si es negativo o cero, no aplicamos compensación: simplemente arrastramos.
  const compensationApplied =
    beforeCompensation > 0 ? Math.min(beforeCompensation, prevCompensation) : 0;
  const result = beforeCompensation - compensationApplied;
  const carryForwardCompensation =
    result >= 0
      ? prevCompensation - compensationApplied // remanente sin usar (≥0)
      : prevCompensation + Math.abs(result); // nuevo saldo a compensar + arrastre

  return {
    vatRepercutido,
    vatSoportado,
    compensationApplied,
    result,
    carryForwardCompensation,
    status: result >= 0 ? 'TO_PAY' : 'TO_COMPENSATE',
  };
}

// ---------------------------------------------------------------------------
// compute130 — modelo 130 acumulativo desde 1 enero
// ---------------------------------------------------------------------------
//
// Fórmula oficial AEAT (autónomos en estimación directa):
//   pagoFraccionado(Q) = max(0,
//      ytdProfit × 20% − ytdRetenciones − Σ pagosFraccionados(Q-1..Q1))
//
// Para iterar los pagos previos se necesitan los YTD acumulados hasta el
// final de cada Q anterior. El llamador los proporciona en `prevQuartersYtd`
// (cada entrada = ingresos+gastos desde 1 enero hasta el fin del Q indicado).
//
// Override manual: si el usuario registró en
// tenant.settings.taxOverrides.model130[year][q] el importe REAL pagado a
// AEAT en un Q anterior, ese valor sustituye al cálculo recursivo.

export const IRPF_FRACTIONAL_RATE = 0.2;

/** Default del % de retención IRPF cuando el tenant no lo tiene configurado.
 *  15% es el estándar para profesionales en estimación directa. Nuevos autónomos
 *  retienen al 7% durante los 3 primeros años (Art. 95.1 RIRPF).
 *  Cierra el Hallazgo #2 del audit del 2026-05-21: antes estaba hardcoded a 15
 *  en `mayBeExempt`, fallando para todo autónomo que no retuviera al 15%. */
export const DEFAULT_IRPF_RATE = 0.15;

/** Ratio que dispara mayBeExempt: si las retenciones cubren >70% de la base
 *  IRPF del periodo, el autónomo podría estar exento del 130 (Art. 109.2 RIRPF).
 *
 *  La norma OFICIAL usa los ingresos del AÑO ANTERIOR. Si no tenemos datos
 *  del año anterior (autónomo nuevo, primera vez en Gainora) caemos al
 *  cálculo del Q en curso como aproximación.
 *
 *  Cierra Hallazgo #4 del audit del 2026-05-21. */
export const HEURISTIC_EXEMPT_RATIO = 0.7;

export interface PrevQuarterYtd {
  /** 1, 2 o 3 — el quarter cuyo fin acumulado se aporta */
  quarter: number;
  income: PeriodIncome;
  deductibles: PeriodDeductibles;
}

export interface Compute130Input {
  year: number;
  quarter: number;
  /** Ingresos del trimestre actual (informativo: grossProfit, irpfRetenido) */
  quarterIncome: PeriodIncome;
  quarterDeductibles: PeriodDeductibles;
  /** Acumulado desde 1 enero hasta fin del trimestre actual */
  ytdIncome: PeriodIncome;
  ytdDeductibles: PeriodDeductibles;
  /** Acumulado desde 1 enero hasta fin de cada Q anterior (1..quarter-1).
   *  Vacío si quarter === 1. */
  prevQuartersYtd: PrevQuarterYtd[];
  /** Overrides manuales por trimestre — opcional */
  overrides?: Record<number, number>;
  /** % de retención IRPF del autónomo (0.07 nuevos autónomos, 0.15 estándar,
   *  0.19 algunos casos profesionales). Si no se pasa, se usa DEFAULT_IRPF_RATE
   *  (0.15). Se lee de `tenant.settings.irpfRate` en el controller. */
  irpfBaseRate?: number;
  /** Ingresos AGREGADOS del año natural ANTERIOR. Si está disponible, mayBeExempt
   *  se calcula sobre estos datos (Art. 109.2 RIRPF). Si está ausente (autónomo
   *  primer año en Gainora), se cae al cálculo aproximado sobre el Q en curso. */
  previousYearIncome?: { net: number; irpf: number };
}

export function compute130(input: Compute130Input): {
  grossProfit: number;
  irpfRetenido: number;
  ytdNet: number;
  ytdDeductibleNet: number;
  ytdProfit: number;
  ytdIrpfRetenido: number;
  previousPayments: number;
  previousPaymentsOverridden: boolean;
  estimate: number;
  mayBeExempt: boolean;
  /** Indica si el cálculo de mayBeExempt usó la base correcta (año anterior,
   *  Art. 109.2 RIRPF) o el fallback aproximado (Q en curso). */
  mayBeExemptBasis: 'PREV_YEAR' | 'CURRENT_QUARTER_APPROX';
} {
  const {
    quarter,
    quarterIncome,
    quarterDeductibles,
    ytdIncome,
    ytdDeductibles,
    prevQuartersYtd,
    overrides,
    irpfBaseRate,
    previousYearIncome,
  } = input;
  const effectiveIrpfRate = irpfBaseRate ?? DEFAULT_IRPF_RATE;

  const ytdNet = ytdIncome.net;
  const ytdDeductibleNet =
    ytdDeductibles.fixedCurrNet +
    ytdDeductibles.fixedInvNet +
    ytdDeductibles.varCurrNet +
    ytdDeductibles.varInvNet;
  const ytdProfit = ytdNet - ytdDeductibleNet;
  const ytdIrpfRetenido = ytdIncome.irpf;

  const quarterNet = quarterIncome.net;
  const quarterDeductibleNet =
    quarterDeductibles.fixedCurrNet +
    quarterDeductibles.fixedInvNet +
    quarterDeductibles.varCurrNet +
    quarterDeductibles.varInvNet;
  const grossProfit = quarterNet - quarterDeductibleNet;
  const irpfRetenido = quarterIncome.irpf;

  let previousPayments = 0;
  let previousPaymentsOverridden = false;
  for (let q = 1; q < quarter; q++) {
    const ov = overrides?.[q];
    let estPrev: number;
    if (typeof ov === 'number') {
      estPrev = ov;
      previousPaymentsOverridden = true;
    } else {
      const prev = prevQuartersYtd.find((p) => p.quarter === q);
      if (!prev) {
        // Sin datos de ese Q — asumimos 0 para no romper el cálculo.
        estPrev = 0;
      } else {
        const prevProfit =
          prev.income.net -
          (prev.deductibles.fixedCurrNet +
            prev.deductibles.fixedInvNet +
            prev.deductibles.varCurrNet +
            prev.deductibles.varInvNet);
        estPrev = Math.max(
          0,
          prevProfit * IRPF_FRACTIONAL_RATE - prev.income.irpf - previousPayments,
        );
      }
    }
    previousPayments += estPrev;
  }

  const estimate = Math.max(
    0,
    ytdProfit * IRPF_FRACTIONAL_RATE - ytdIrpfRetenido - previousPayments,
  );

  // mayBeExempt — Art. 109.2 RIRPF
  // ──────────────────────────────────────────────────────────────────────
  // Norma: el contribuyente está exento del 130 si >70% de los ingresos
  // del AÑO ANTERIOR llevaron retención. Si tenemos `previousYearIncome`,
  // usamos esa base (cálculo correcto). Si no, fallback al Q actual.
  let mayBeExempt: boolean;
  let mayBeExemptBasis: 'PREV_YEAR' | 'CURRENT_QUARTER_APPROX';
  if (previousYearIncome && previousYearIncome.net > 0) {
    mayBeExempt =
      previousYearIncome.irpf / (previousYearIncome.net * effectiveIrpfRate) >
      HEURISTIC_EXEMPT_RATIO;
    mayBeExemptBasis = 'PREV_YEAR';
  } else {
    mayBeExempt =
      quarterIncome.net > 0 &&
      quarterIncome.irpf / (quarterIncome.net * effectiveIrpfRate) > HEURISTIC_EXEMPT_RATIO;
    mayBeExemptBasis = 'CURRENT_QUARTER_APPROX';
  }

  return {
    grossProfit,
    irpfRetenido,
    ytdNet,
    ytdDeductibleNet,
    ytdProfit,
    ytdIrpfRetenido,
    previousPayments,
    previousPaymentsOverridden,
    estimate,
    mayBeExempt,
    mayBeExemptBasis,
  };
}

// ---------------------------------------------------------------------------
// buildMonthsBreakdown — desglose por mes del trimestre
// ---------------------------------------------------------------------------

export function buildMonthsBreakdown(
  invoices: InvoiceInput[],
  criterion: TaxCriterion,
  year: number,
  quarter: number,
): { month: number; label: string; net: number; vat: number }[] {
  const out: { month: number; label: string; net: number; vat: number }[] = [];
  for (let m = (quarter - 1) * 3; m < quarter * 3; m++) {
    const mStart = new Date(Date.UTC(year, m, 1));
    const mEnd = new Date(Date.UTC(year, m + 1, 1));
    const inc = computeIncome(invoices, criterion, mStart, mEnd);
    out.push({
      month: m + 1,
      label: MONTH_LABELS[m] ?? String(m + 1),
      net: round2(inc.net),
      vat: round2(inc.vat),
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// buildTaxSummary — ensambla el TaxSummaryData final
// ---------------------------------------------------------------------------

export interface BuildTaxSummaryInput {
  year: number;
  quarter: number;
  criterion: TaxCriterion;
  invoices: InvoiceInput[];
  fixedCosts: FixedCostInput[];
  variableCosts: VariableCostInput[];
  /** taxOverrides.model130[year][quarter] del tenant.settings */
  taxOverridesModel130?: Record<string, Record<string, number>>;
  /** taxOverrides.model303[year][quarter] del tenant.settings.
   *  Para cada Q, registra el RESULTADO REAL presentado a AEAT (>0 a ingresar,
   *  <0 a compensar). Cuando existe, sustituye al cálculo recursivo del
   *  arrastre de la casilla 67. Necesario porque AEAT permite correcciones
   *  que no podemos reproducir. */
  taxOverridesModel303?: Record<string, Record<string, number>>;
  /** % retención IRPF del autónomo. Si no se pasa, se usa DEFAULT_IRPF_RATE (15%).
   *  Se lee de `tenant.settings.irpfRate` en el controller. */
  irpfBaseRate?: number;
  /** Ingresos del año natural anterior agregados (net+irpf). Cuando se pasa,
   *  `mayBeExempt` se calcula sobre estos datos (Art. 109.2 RIRPF). Si se
   *  omite, fallback al Q en curso. El controller lo carga consultando las
   *  facturas del año-1. */
  previousYearIncome?: { net: number; irpf: number };
}

export function buildTaxSummary(input: BuildTaxSummaryInput): TaxSummaryData {
  const { year, quarter, criterion, invoices, fixedCosts, variableCosts } = input;
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const from = new Date(Date.UTC(year, (quarter - 1) * 3, 1));
  const to = new Date(Date.UTC(year, quarter * 3, 1));

  const incQ = computeIncome(invoices, criterion, from, to);
  const dedQ = computeDeductibles(fixedCosts, variableCosts, from, to);
  const monthsBreakdown = buildMonthsBreakdown(invoices, criterion, year, quarter);

  const totalNet = incQ.net;
  const totalVatRep = incQ.vat;
  const totalIrpf = incQ.irpf;
  const invoicesCount = incQ.count;

  const currentNet = dedQ.fixedCurrNet + dedQ.varCurrNet;
  const currentVat = dedQ.fixedCurrVat + dedQ.varCurrVat;
  const investNet = dedQ.fixedInvNet + dedQ.varInvNet;
  const investVat = dedQ.fixedInvVat + dedQ.varInvVat;
  const totalVatSupported = currentVat + investVat;
  const totalDeductibleNet = currentNet + investNet;
  const fixedNetInQuarter = dedQ.fixedCurrNet + dedQ.fixedInvNet;
  const fixedVatDeductible = dedQ.fixedCurrVat + dedQ.fixedInvVat;
  const varNetInQuarter = dedQ.varCurrNet + dedQ.varInvNet;
  const varVatDeductible = dedQ.varCurrVat + dedQ.varInvVat;

  // Modelo 303 casilla 67 — saldo a compensar arrastrado de Qs anteriores.
  // Reproducimos recursivamente los Qs anteriores de este año para conocer su
  // resultado y arrastrar la compensación pendiente al Q actual. Si hay
  // override manual en taxOverrides.model303[year][q], ese valor (que es el
  // resultado real presentado a AEAT) reemplaza al cálculo recursivo.
  const overridesModel303Numeric: Record<number, number> = {};
  const ov303Year = input.taxOverridesModel303?.[String(year)];
  if (ov303Year) {
    for (const [qStr, val] of Object.entries(ov303Year)) {
      const qn = Number(qStr);
      if (Number.isInteger(qn) && typeof val === 'number') overridesModel303Numeric[qn] = val;
    }
  }
  let compensationFromPrevious = 0;
  for (let q = 1; q < quarter; q++) {
    const override = overridesModel303Numeric[q];
    let qResult: number;
    if (typeof override === 'number') {
      qResult = override;
    } else {
      const qFrom = new Date(Date.UTC(year, (q - 1) * 3, 1));
      const qTo = new Date(Date.UTC(year, q * 3, 1));
      const incPrev = computeIncome(invoices, criterion, qFrom, qTo);
      const dedPrev = computeDeductibles(fixedCosts, variableCosts, qFrom, qTo);
      const prevR = compute303({
        income: incPrev,
        deductibles: dedPrev,
        compensationFromPrevious,
      });
      qResult = prevR.result;
      compensationFromPrevious = prevR.carryForwardCompensation;
      continue;
    }
    // Aplicar el resultado override: si <0, se suma al saldo a compensar; si
    // >0, se considera que el contribuyente lo ingresó y no aporta arrastre.
    if (qResult < 0) compensationFromPrevious += Math.abs(qResult);
    // Si qResult > 0 y había compensación previa, asumimos que el usuario ya
    // la usó dentro del importe que pagó — no la mantenemos.
    else if (qResult > 0) compensationFromPrevious = 0;
  }

  const r303 = compute303({
    income: incQ,
    deductibles: dedQ,
    compensationFromPrevious,
  });

  // Modelo 130: necesitamos YTD + YTD acumulados hasta fin de cada Q anterior
  const incYtd = computeIncome(invoices, criterion, yearStart, to);
  const dedYtd = computeDeductibles(fixedCosts, variableCosts, yearStart, to);
  const prevQuartersYtd: PrevQuarterYtd[] = [];
  for (let q = 1; q < quarter; q++) {
    const qTo = new Date(Date.UTC(year, q * 3, 1));
    prevQuartersYtd.push({
      quarter: q,
      income: computeIncome(invoices, criterion, yearStart, qTo),
      deductibles: computeDeductibles(fixedCosts, variableCosts, yearStart, qTo),
    });
  }

  // Convertir overrides string→number a number→number
  const overridesNumeric: Record<number, number> = {};
  const overridesForYear = input.taxOverridesModel130?.[String(year)];
  if (overridesForYear) {
    for (const [qStr, val] of Object.entries(overridesForYear)) {
      const qn = Number(qStr);
      if (Number.isInteger(qn) && typeof val === 'number') overridesNumeric[qn] = val;
    }
  }

  const r130 = compute130({
    year,
    quarter,
    quarterIncome: incQ,
    quarterDeductibles: dedQ,
    ytdIncome: incYtd,
    ytdDeductibles: dedYtd,
    prevQuartersYtd,
    overrides: overridesNumeric,
    irpfBaseRate: input.irpfBaseRate,
    previousYearIncome: input.previousYearIncome,
  });

  return {
    period: {
      year,
      quarter,
      from: from.toISOString(),
      to: to.toISOString(),
      label: `Q${quarter} ${year}`,
    },
    criterion,
    invoices: {
      count: invoicesCount,
      totalNet: round2(totalNet),
      totalVat: round2(totalVatRep),
      totalIrpf: round2(totalIrpf),
      totalGross: round2(totalNet + totalVatRep),
      byVatRate: Array.from(incQ.byVatRate.entries())
        .map(([rate, v]) => ({ rate: parseFloat(rate), base: round2(v.base), vat: round2(v.vat) }))
        .sort((a, b) => b.rate - a.rate),
      domesticByVatRate: Array.from(incQ.domesticByVatRate.entries())
        .map(([rate, v]) => ({ rate: parseFloat(rate), base: round2(v.base), vat: round2(v.vat) }))
        .sort((a, b) => b.rate - a.rate),
      surchargeByRate: Array.from(incQ.surchargeByRate.entries())
        .map(([rate, v]) => ({
          rate: parseFloat(rate),
          base: round2(v.base),
          surcharge: round2(v.surcharge),
        }))
        .sort((a, b) => b.rate - a.rate),
      intraCommunity: {
        base: round2(incQ.intraCommunityNet),
        vat: round2(incQ.intraCommunityVat),
      },
      exportNet: round2(incQ.exportNet),
      totalSurcharge: round2(incQ.surcharge),
    },
    deductibleExpenses: {
      fixedNet: round2(fixedNetInQuarter),
      fixedVat: round2(fixedVatDeductible),
      varNet: round2(varNetInQuarter),
      varVat: round2(varVatDeductible),
      totalNet: round2(totalDeductibleNet),
      totalVat: round2(totalVatSupported),
      currentNet: round2(currentNet),
      currentVat: round2(currentVat),
      investmentNet: round2(investNet),
      investmentVat: round2(investVat),
    },
    model303: {
      vatRepercutido: round2(r303.vatRepercutido),
      vatSoportado: round2(r303.vatSoportado),
      compensationApplied: round2(r303.compensationApplied),
      result: round2(r303.result),
      carryForwardCompensation: round2(r303.carryForwardCompensation),
      status: r303.status,
    },
    model130: {
      grossProfit: round2(r130.grossProfit),
      irpfRetenido: round2(r130.irpfRetenido),
      ytdNet: round2(r130.ytdNet),
      ytdDeductibleNet: round2(r130.ytdDeductibleNet),
      ytdProfit: round2(r130.ytdProfit),
      ytdIrpfRetenido: round2(r130.ytdIrpfRetenido),
      previousPayments: round2(r130.previousPayments),
      previousPaymentsOverridden: r130.previousPaymentsOverridden,
      estimate: round2(r130.estimate),
      mayBeExempt: r130.mayBeExempt,
      mayBeExemptBasis: r130.mayBeExemptBasis,
    },
    monthsBreakdown,
  };
}

// ---------------------------------------------------------------------------
// buildTaxBreakdown — desglose factura a factura (trazabilidad)
// ---------------------------------------------------------------------------
//
// Criterio #5 del sello de fiabilidad 99.99%: el usuario debe poder pulsar
// "ver desglose" sobre cualquier número del 303/130 y ver QUÉ facturas /
// gastos componen ese número. Esta función entrega los datos para esa vista.
//
// Distingue facturas normales de rectificativas (cuando rectifies != null).
// Si la rectificativa tiene appliedAt, se reporta como aplicada a su Q
// indicado (puede no coincidir con issueDate).

export interface InvoiceBreakdownItem {
  id: string;
  number: string | null;
  series: string;
  issueDate: string;
  appliedAt: string;
  clientName: string;
  taxRegime: TaxRegime;
  isRectification: boolean;
  rectificationReason: string | null;
  rectifies: { number: string | null; series: string } | null;
  subtotalNet: number;
  totalVat: number;
  totalIrpf: number;
  totalGross: number;
  status: InvoiceStatus;
}

export interface CostBreakdownItem {
  id: string;
  name: string;
  netInPeriod: number;
  vatInPeriod: number;
  vatRate: number;
  isInvestment: boolean;
  origin: 'FIXED' | 'VARIABLE';
}

export interface TaxBreakdown {
  period: { year: number; quarter: number; from: string; to: string; label: string };
  invoices: InvoiceBreakdownItem[];
  costs: CostBreakdownItem[];
  totals: {
    invoicesNet: number;
    invoicesVat: number;
    invoicesIrpf: number;
    costsNet: number;
    costsVat: number;
  };
}

export interface InvoiceBreakdownInput extends InvoiceInput {
  id: string;
  number: string | null;
  series: string;
  clientName: string;
  rectificationReason: string | null;
  rectifies: { number: string | null; series: string } | null;
}

export interface FixedCostBreakdownInput extends FixedCostInput {
  id: string;
  name: string;
}

export interface VariableCostBreakdownInput extends VariableCostInput {
  id: string;
  name: string;
}

export interface BuildBreakdownInput {
  year: number;
  quarter: number;
  criterion: TaxCriterion;
  invoices: InvoiceBreakdownInput[];
  fixedCosts: FixedCostBreakdownInput[];
  variableCosts: VariableCostBreakdownInput[];
}

export function buildTaxBreakdown(input: BuildBreakdownInput): TaxBreakdown {
  const { year, quarter, criterion, invoices, fixedCosts, variableCosts } = input;
  const from = new Date(Date.UTC(year, (quarter - 1) * 3, 1));
  const to = new Date(Date.UTC(year, quarter * 3, 1));

  const items: InvoiceBreakdownItem[] = [];
  let invNet = 0;
  let invVat = 0;
  let invIrpf = 0;

  for (const inv of invoices) {
    const effectiveDate = inv.appliedAt ?? inv.issueDate;
    if (criterion === 'ACCRUAL') {
      if (inv.status !== 'ISSUED' && inv.status !== 'PAID') continue;
      if (effectiveDate < from || effectiveDate >= to) continue;
      items.push(buildInvoiceItem(inv, 1));
      invNet += inv.subtotalNet;
      invVat += inv.totalVat;
      invIrpf += inv.totalIrpf;
    } else {
      // CASH: prorrateo por cobros en el periodo
      if (inv.status === 'VOIDED' || inv.totalGross === 0) continue;
      const txs = inv.transactions ?? [];
      const paidInPeriod = txs
        .filter((t) => {
          const d = new Date(t.paidAt);
          return d >= from && d < to;
        })
        .reduce((s, t) => s + t.amount, 0);
      if (paidInPeriod === 0) continue;
      const fraction = paidInPeriod / inv.totalGross;
      items.push(buildInvoiceItem(inv, fraction));
      invNet += inv.subtotalNet * fraction;
      invVat += inv.totalVat * fraction;
      invIrpf += inv.totalIrpf * fraction;
    }
  }

  // Costes: usamos computeDeductibles para obtener los totales por entry no es
  // posible directamente — aquí calculamos cada coste de manera independiente.
  const costItems: CostBreakdownItem[] = [];
  let cNet = 0;
  let cVat = 0;
  const months = Math.max(0, monthsInRangeUtc(from, to));
  for (const fc of fixedCosts) {
    if (!fc.isActive) continue;
    const vatRate = fc.vatRate ?? FIXED_VAT_DEFAULT;
    const factor = 1 + vatRate / 100;
    const netOcc = fc.amount / factor;
    const vatOcc = fc.amount - netOcc;
    let mult = 0;
    if (fc.frequency === 'MONTHLY') mult = months;
    else if (fc.frequency === 'QUARTERLY') mult = months / 3;
    else if (fc.frequency === 'YEARLY') mult = months / 12;
    const n = round2(netOcc * mult);
    const v = round2(vatOcc * mult);
    if (n === 0 && v === 0) continue;
    costItems.push({
      id: fc.id,
      name: fc.name,
      netInPeriod: n,
      vatInPeriod: v,
      vatRate,
      isInvestment: fc.isInvestment,
      origin: 'FIXED',
    });
    cNet += n;
    cVat += v;
  }
  for (const vc of variableCosts) {
    if (vc.date < from || vc.date >= to) continue;
    const total = vc.amount * (vc.quantity ?? 1);
    const vatRate = vc.vatRate ?? 0;
    const factor = 1 + vatRate / 100;
    const n = round2(vc.priceIncludesVat ? total / factor : total);
    const v = round2(
      vc.priceIncludesVat
        ? total - (vc.amount * (vc.quantity ?? 1)) / factor
        : (total * vatRate) / 100,
    );
    costItems.push({
      id: vc.id,
      name: vc.name,
      netInPeriod: n,
      vatInPeriod: v,
      vatRate,
      isInvestment: vc.isInvestment,
      origin: 'VARIABLE',
    });
    cNet += n;
    cVat += v;
  }

  return {
    period: {
      year,
      quarter,
      from: from.toISOString(),
      to: to.toISOString(),
      label: `Q${quarter} ${year}`,
    },
    invoices: items,
    costs: costItems,
    totals: {
      invoicesNet: round2(invNet),
      invoicesVat: round2(invVat),
      invoicesIrpf: round2(invIrpf),
      costsNet: round2(cNet),
      costsVat: round2(cVat),
    },
  };
}

function buildInvoiceItem(inv: InvoiceBreakdownInput, fraction: number): InvoiceBreakdownItem {
  return {
    id: inv.id,
    number: inv.number,
    series: inv.series,
    issueDate: inv.issueDate.toISOString(),
    appliedAt: (inv.appliedAt ?? inv.issueDate).toISOString(),
    clientName: inv.clientName,
    taxRegime: inv.taxRegime,
    isRectification: inv.rectifies != null,
    rectificationReason: inv.rectificationReason,
    rectifies: inv.rectifies,
    subtotalNet: round2(inv.subtotalNet * fraction),
    totalVat: round2(inv.totalVat * fraction),
    totalIrpf: round2(inv.totalIrpf * fraction),
    totalGross: round2(inv.totalGross * fraction),
    status: inv.status,
  };
}

// ============================================================================
// Modelo 390 — Resumen Anual de IVA
// ============================================================================
// Cierra A0.6 del roadmap maestro. Sin este modelo la app no vale para cerrar
// un ejercicio fiscal completo. Es el "cuadre" de los 4 trimestres del 303
// más algunas casillas anuales informativas.
//
// La AEAT verifica que: suma de las casillas trimestrales del 303 == 390.
// Si discrepa, posible regularización o inspección. Nuestro 390 garantiza
// que cuadra POR CONSTRUCCIÓN — sumamos los mismos cálculos del 303.

export interface AnnualVatSummaryByRate {
  rate: number;
  base: number;
  vat: number;
}

export interface Model390 {
  year: number;
  /** Acumulado anual de operaciones interiores corrientes (casillas 01-09 anuales). */
  domesticByVatRate: AnnualVatSummaryByRate[];
  /** Recargo de equivalencia anual (casillas 16-21 anuales). */
  surchargeByRate: { rate: number; base: number; surcharge: number }[];
  /** Entregas intracomunitarias anuales (casilla 59 anual). */
  intraCommunity: { base: number; vat: number };
  /** Exportaciones a tercer país (casilla 60 anual). */
  exportNet: number;
  /** IVA repercutido anual total. */
  vatRepercutidoAnnual: number;
  /** IVA soportado anual total (todos los Qs). */
  vatSoportadoAnnual: number;
  /** Saldo neto del año (puede ser a ingresar o a compensar). */
  netResult: number;
  /** Desglose trimestral con los resultados que se presentaron en cada 303. */
  quarterlyBreakdown: {
    quarter: 1 | 2 | 3 | 4;
    vatRepercutido: number;
    vatSoportado: number;
    result: number;
  }[];
  /** Estado de cuadre: 'ok' si Σ trimestres ≈ anual; 'mismatch' si hay desvío
   *  mayor que TOLERANCE (raro — apunta a bug o redondeo extremo). */
  reconciliation: 'ok' | 'mismatch';
  reconciliationDelta: number;
}

const MOD390_TOLERANCE_EUR = 1; // 1 euro de tolerancia por redondeos

export interface BuildAnnual390Input {
  year: number;
  criterion: TaxCriterion;
  invoices: InvoiceInput[];
  fixedCosts: FixedCostInput[];
  variableCosts: VariableCostInput[];
  /** Mismos overrides que buildTaxSummary para mantener coherencia. */
  taxOverridesModel303?: Record<string, Record<string, number>>;
}

export function buildAnnualSummary390(input: BuildAnnual390Input): Model390 {
  const { year, criterion, invoices, fixedCosts, variableCosts } = input;

  const yearStart = new Date(Date.UTC(year, 0, 1));
  const yearEnd = new Date(Date.UTC(year + 1, 0, 1));

  // Agregados anuales directos sobre el rango completo.
  const annualInc = computeIncome(invoices, criterion, yearStart, yearEnd);
  const annualDed = computeDeductibles(fixedCosts, variableCosts, yearStart, yearEnd);
  const vatSoportadoAnnual = round2(
    annualDed.fixedCurrVat + annualDed.fixedInvVat + annualDed.varCurrVat + annualDed.varInvVat,
  );
  const vatRepercutidoAnnual = round2(annualInc.vat);

  // Cuadre trimestre por trimestre, replicando exactamente lo que se presenta
  // en cada 303 (incluyendo carryForwardCompensation).
  const quarterlyBreakdown: Model390['quarterlyBreakdown'] = [];
  let qSum = 0;
  let carryFromPrev = 0;
  const overridesYear = input.taxOverridesModel303?.[String(year)];
  for (const q of [1, 2, 3, 4] as const) {
    const from = new Date(Date.UTC(year, (q - 1) * 3, 1));
    const to = new Date(Date.UTC(year, q * 3, 1));
    const incQ = computeIncome(invoices, criterion, from, to);
    const dedQ = computeDeductibles(fixedCosts, variableCosts, from, to);
    const override = overridesYear?.[String(q)];
    if (typeof override === 'number') {
      // Resultado presentado real: el override es lo que el usuario ingresó/compensó.
      quarterlyBreakdown.push({
        quarter: q,
        vatRepercutido: round2(incQ.vat),
        vatSoportado: round2(
          dedQ.fixedCurrVat + dedQ.fixedInvVat + dedQ.varCurrVat + dedQ.varInvVat,
        ),
        result: round2(override),
      });
      qSum += override;
      // Si override <0, pasa a carry.
      carryFromPrev = override < 0 ? Math.abs(override) : 0;
      continue;
    }
    const r = compute303({
      income: incQ,
      deductibles: dedQ,
      compensationFromPrevious: carryFromPrev,
    });
    quarterlyBreakdown.push({
      quarter: q,
      vatRepercutido: round2(r.vatRepercutido),
      vatSoportado: round2(r.vatSoportado),
      result: round2(r.result),
    });
    qSum += r.result;
    carryFromPrev = r.carryForwardCompensation;
  }

  // Para el cuadre comparamos: suma de results trimestrales vs neto anual.
  // El neto anual es vatRepercutido - vatSoportado SIN compensaciones porque
  // las compensaciones son arrastres internos entre trimestres — no afectan
  // el saldo neto del año.
  const netResult = round2(vatRepercutidoAnnual - vatSoportadoAnnual);
  const reconciliationDelta = round2(Math.abs(qSum - netResult));
  const reconciliation: 'ok' | 'mismatch' =
    reconciliationDelta <= MOD390_TOLERANCE_EUR ? 'ok' : 'mismatch';

  return {
    year,
    domesticByVatRate: Array.from(annualInc.domesticByVatRate.entries())
      .map(([rate, v]) => ({ rate: parseFloat(rate), base: round2(v.base), vat: round2(v.vat) }))
      .sort((a, b) => b.rate - a.rate),
    surchargeByRate: Array.from(annualInc.surchargeByRate.entries())
      .map(([rate, v]) => ({
        rate: parseFloat(rate),
        base: round2(v.base),
        surcharge: round2(v.surcharge),
      }))
      .sort((a, b) => b.rate - a.rate),
    intraCommunity: {
      base: round2(annualInc.intraCommunityNet),
      vat: round2(annualInc.intraCommunityVat),
    },
    exportNet: round2(annualInc.exportNet),
    vatRepercutidoAnnual,
    vatSoportadoAnnual,
    netResult,
    quarterlyBreakdown,
    reconciliation,
    reconciliationDelta,
  };
}

// ============================================================================
// Modelo 349 — Declaración recapitulativa de operaciones intracomunitarias
// ============================================================================
// Cierra A0.7 del roadmap maestro. Lista TODAS las operaciones EU_INTRA del
// periodo (trimestral o mensual) agrupadas por cliente, con su NIF-IVA y
// el tipo de operación. Sin este modelo, los freelances digitales con
// clientes UE NO pueden cumplir.

export interface Model349Operation {
  /** NIF-IVA del cliente UE (ES + dígitos, o letra país + dígitos). */
  clientTaxId: string;
  clientName: string;
  /** 'E' entrega de bienes/servicios (lo normal en autónomos digitales).
   *  'A' adquisición. 'T' triangular. Para autónomo medio = 'E'. */
  operationType: 'E' | 'A' | 'T';
  base: number;
}

export interface Model349 {
  year: number;
  quarter: 1 | 2 | 3 | 4;
  from: string;
  to: string;
  operations: Model349Operation[];
  totalBase: number;
  totalOperations: number;
}

export interface InvoiceForModel349 extends InvoiceInput {
  clientTaxId: string | null;
  clientName: string;
}

export interface BuildModel349Input {
  year: number;
  quarter: 1 | 2 | 3 | 4;
  criterion: TaxCriterion;
  invoices: InvoiceForModel349[];
}

export function buildModel349(input: BuildModel349Input): Model349 {
  const { year, quarter, criterion, invoices } = input;
  const from = new Date(Date.UTC(year, (quarter - 1) * 3, 1));
  const to = new Date(Date.UTC(year, quarter * 3, 1));

  // Agrupamos por clientTaxId + operationType.
  // Para autónomos digitales, operación tipo 'E' (entrega).
  const groups = new Map<string, Model349Operation>();
  let totalBase = 0;

  for (const inv of invoices) {
    if (inv.taxRegime !== 'EU_INTRA') continue;
    if (inv.status === 'VOIDED') continue;
    if (!inv.clientTaxId) continue; // sin NIF-IVA no se puede declarar
    const effectiveDate = inv.appliedAt ?? inv.issueDate;
    let baseFraction = 0;
    if (criterion === 'ACCRUAL') {
      if (inv.status !== 'ISSUED' && inv.status !== 'PAID') continue;
      if (effectiveDate < from || effectiveDate >= to) continue;
      baseFraction = 1;
    } else {
      // CASH: prorrateo por cobros
      const txs = inv.transactions ?? [];
      const paidInPeriod = txs
        .filter((t) => {
          const d = new Date(t.paidAt);
          return d >= from && d < to;
        })
        .reduce((s, t) => s + t.amount, 0);
      if (paidInPeriod === 0 || inv.totalGross === 0) continue;
      baseFraction = paidInPeriod / inv.totalGross;
    }
    const baseContrib = round2(inv.subtotalNet * baseFraction);
    const opType: 'E' = 'E'; // autónomo digital típico: entregas
    const key = `${inv.clientTaxId}|${opType}`;
    const existing = groups.get(key);
    if (existing) {
      existing.base = round2(existing.base + baseContrib);
    } else {
      groups.set(key, {
        clientTaxId: inv.clientTaxId,
        clientName: inv.clientName,
        operationType: opType,
        base: baseContrib,
      });
    }
    totalBase += baseContrib;
  }

  const operations = Array.from(groups.values()).sort((a, b) => b.base - a.base);

  return {
    year,
    quarter,
    from: from.toISOString(),
    to: to.toISOString(),
    operations,
    totalBase: round2(totalBase),
    totalOperations: operations.length,
  };
}

// ============================================================================
// Modelo 100 — Declaración del IRPF anual (renta) — INDICATIVO
// ============================================================================
// Elena: "esto sería un GOLPE EN LA MESA. Borrador de renta hecho desde
// Gainora". M1.1 del roadmap maestro.
//
// IMPORTANTE: este cálculo es SIMPLIFICADO e INDICATIVO. La renta real
// considera mínimos personales y familiares, deducciones autonómicas,
// rentas de otros orígenes (alquileres, capital), planes de pensiones,
// donaciones, etc. — nada de eso entra en esta primera capa.
//
// Esta capa sólo cubre el rendimiento de actividades económicas en
// estimación directa simplificada, con tramos estatales 2024 (LIRPF
// Art. 63 + 67), y resta los pagos fraccionados ya hechos (modelo 130
// trimestrales) y las retenciones aplicadas por clientes (IRPF en
// facturas).
//
// La salida lleva el flag `isIndicative: true` y un mensaje que el
// frontend debe mostrar destacado. NO sustituye el borrador real de
// Hacienda — sirve para que el autónomo vea "más o menos cuánto sale".

/**
 * Tramos estatales del IRPF 2024 (Art. 63 LIRPF + parte autonómica
 * media 50/50). Total agregado para simplificar — la AEAT usa
 * estatales + autonómicas separadas pero la suma agregada da una
 * aproximación razonable.
 */
const IRPF_BRACKETS_2024: ReadonlyArray<{ from: number; to: number | null; rate: number }> = [
  { from: 0, to: 12450, rate: 19 },
  { from: 12450, to: 20200, rate: 24 },
  { from: 20200, to: 35200, rate: 30 },
  { from: 35200, to: 60000, rate: 37 },
  { from: 60000, to: 300000, rate: 45 },
  { from: 300000, to: null, rate: 47 },
] as const;

export interface Model100Input {
  year: number;
  /** Ingresos anuales del autónomo (ya descontadas devoluciones).
   *  Base imponible de actividades económicas. */
  netIncome: number;
  /** Gastos deducibles del ejercicio (sin IVA — sólo netos). */
  deductibleExpenses: number;
  /** Suma de IRPF retenido en facturas emitidas a profesionales (las
   *  que tuvieron retención 7% / 15%). */
  irpfWithheld: number;
  /** Suma de los 4 pagos fraccionados del modelo 130 ya presentados. */
  previousQuarterlyPayments: number;
}

export interface Model100Bracket {
  from: number;
  to: number | null;
  rate: number;
  amountInBracket: number;
  taxFromBracket: number;
}

export interface Model100 {
  year: number;
  /** Rendimiento neto = ingresos − gastos. Base sobre la que se calcula. */
  netProfit: number;
  /** Cuota íntegra = suma de los tramos progresivos aplicados. */
  totalTax: number;
  /** Retenciones ya soportadas + pagos fraccionados ya hechos. */
  totalPrepaid: number;
  /** Resultado = totalTax − totalPrepaid. Positivo = a pagar,
   *  negativo = a devolver. */
  result: number;
  status: 'TO_PAY' | 'TO_REFUND';
  /** Desglose por tramo aplicado. */
  brackets: Model100Bracket[];
  /** Bandera obligatoria — el frontend debe mostrar que es estimación
   *  y NO sustituye al borrador real de la AEAT. */
  isIndicative: true;
  indicativeNote: string;
}

export function buildModel100(input: Model100Input): Model100 {
  const netProfit = round2(input.netIncome - input.deductibleExpenses);

  // Si el rendimiento neto es ≤ 0, la cuota es 0. Sólo cuentan las
  // retenciones y pagos fraccionados (todo se devuelve).
  if (netProfit <= 0) {
    const totalPrepaid = round2(input.irpfWithheld + input.previousQuarterlyPayments);
    return {
      year: input.year,
      netProfit,
      totalTax: 0,
      totalPrepaid,
      result: round2(0 - totalPrepaid),
      status: totalPrepaid > 0 ? 'TO_REFUND' : 'TO_PAY',
      brackets: [],
      isIndicative: true,
      indicativeNote:
        'Cálculo simplificado. NO sustituye el borrador real de la AEAT. Las retenciones soportadas + pagos fraccionados son todo devolución.',
    };
  }

  // Aplicar tramos progresivos.
  const brackets: Model100Bracket[] = [];
  let totalTax = 0;
  let remaining = netProfit;
  let cumulative = 0;
  for (const bracket of IRPF_BRACKETS_2024) {
    if (remaining <= 0) break;
    const bracketCap = bracket.to === null ? Infinity : bracket.to;
    const bracketRoom = bracketCap - bracket.from;
    const amountInBracket = Math.min(remaining, bracketRoom);
    if (amountInBracket <= 0) {
      cumulative = bracketCap;
      continue;
    }
    const taxFromBracket = round2((amountInBracket * bracket.rate) / 100);
    brackets.push({
      from: bracket.from,
      to: bracket.to,
      rate: bracket.rate,
      amountInBracket: round2(amountInBracket),
      taxFromBracket,
    });
    totalTax = round2(totalTax + taxFromBracket);
    remaining -= amountInBracket;
    cumulative = bracketCap;
  }

  const totalPrepaid = round2(input.irpfWithheld + input.previousQuarterlyPayments);
  const result = round2(totalTax - totalPrepaid);

  return {
    year: input.year,
    netProfit,
    totalTax,
    totalPrepaid,
    result,
    status: result >= 0 ? 'TO_PAY' : 'TO_REFUND',
    brackets,
    isIndicative: true,
    indicativeNote:
      'Cálculo simplificado del IRPF anual. Aplica tramos estatales 2024 sobre el rendimiento neto (ingresos − gastos), resta retenciones soportadas + pagos fraccionados ya hechos. NO incluye mínimo personal/familiar, deducciones autonómicas, rentas de otros orígenes ni circunstancias personales. NO sustituye el borrador real de la AEAT — usa Renta Web cuando se abra la campaña.',
  };
}
