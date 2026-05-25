// ============================================================================
// businessSnapshot.ts — "Tu negocio en 1 minuto" — 3 números clave
// ============================================================================
// PLAN_UNICIDAD Ola U6.1 — Apple: la home muestra 3 números grandes con
// semaforización. Cero gráficos decorativos. Cero CRM widgets. Solo lo
// que importa.
//
// Los 3 números:
// 1. cashflow30d: ¿cuánto vas a tener en caja en 30 días?
// 2. taxThisQuarter: ¿cuánto pagarás de Hacienda este trimestre?
// 3. topClientConcentration: ¿qué % depende de tu mayor cliente?
//
// Cada uno con band verde/ámbar/rojo y mensaje humano. Función pura.
// ============================================================================

export type Band = 'verde' | 'ámbar' | 'rojo';

export interface MetricCard {
  /** Identificador estable */
  id: 'cashflow30d' | 'taxThisQuarter' | 'topClientConcentration';
  /** Etiqueta humana corta */
  label: string;
  /** Valor formateado para mostrar (€ con miles separados) */
  formattedValue: string;
  /** Valor numérico crudo */
  rawValue: number;
  /** Banda semafórica */
  band: Band;
  /** Mensaje humano de 1 frase */
  humanMessage: string;
  /** Acción sugerida si aplica */
  suggestedAction?: string;
}

export interface BusinessSnapshotInput {
  /** Caja actual (saldo banco + efectivo declarado) */
  currentBalance: number;
  /** Cobros previstos en 30 días (facturas emitidas con vencimiento <= 30d) */
  expectedPaymentsNext30d: number;
  /** Gastos previstos en 30 días (fijos + variables recurrentes) */
  expectedExpensesNext30d: number;
  /** Importe del 303 + 130 estimado del Q actual */
  taxAmountThisQuarter: number;
  /** % top cliente sobre facturación del año (0-100) */
  topClientPctOfYear: number;
  /** Nombre del top cliente para microcopy */
  topClientName?: string;
  /** Ingreso mensual medio del usuario para contextualizar */
  monthlyAverageIncome: number;
}

export interface BusinessSnapshotOutput {
  cards: MetricCard[];
  /** Status global derivado de las cards */
  overallBand: Band;
  generatedAt: string;
}

function fmtEur(amount: number): string {
  return `${amount >= 0 ? '' : '−'}${Math.abs(amount).toLocaleString('es-ES', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}€`;
}

function cashflow30d(input: BusinessSnapshotInput): MetricCard {
  const projected =
    input.currentBalance + input.expectedPaymentsNext30d - input.expectedExpensesNext30d;
  let band: Band = 'verde';
  let humanMessage = '';
  let suggestedAction: string | undefined;

  if (projected < 0) {
    band = 'rojo';
    humanMessage = `En 30 días tu caja proyectada está en negativo. Vas a necesitar reservas o acelerar cobros.`;
    suggestedAction =
      'Revisa cobros pendientes; quizás puedas adelantar facturación o pedir factoring.';
  } else if (projected < input.monthlyAverageIncome * 0.5) {
    band = 'ámbar';
    humanMessage = `Caja ajustada en 30 días: solo medio mes de facturación. Vigila el cashflow.`;
    suggestedAction = 'Considera reservar el 25% del próximo cobro para colchón.';
  } else {
    band = 'verde';
    humanMessage = `Tu caja proyectada en 30 días está sana.`;
  }

  const card: MetricCard = {
    id: 'cashflow30d',
    label: 'Caja en 30 días',
    formattedValue: fmtEur(projected),
    rawValue: projected,
    band,
    humanMessage,
  };
  if (suggestedAction) card.suggestedAction = suggestedAction;
  return card;
}

function taxThisQuarter(input: BusinessSnapshotInput): MetricCard {
  const amount = input.taxAmountThisQuarter;
  let band: Band = 'verde';
  let humanMessage = '';
  let suggestedAction: string | undefined;

  // Banda según si tienes caja para cubrirlo
  const cashAfterTax = input.currentBalance - amount;

  if (amount === 0) {
    band = 'verde';
    humanMessage = 'Este trimestre no toca pagar Hacienda. A devolver o sin actividad.';
  } else if (cashAfterTax < 0) {
    band = 'rojo';
    humanMessage = `Pagar Hacienda este Q te dejaría sin caja. Empieza a separar HOY.`;
    suggestedAction = `Reserva ${Math.ceil(amount / 30).toLocaleString('es-ES')}€/día durante el resto del Q.`;
  } else if (cashAfterTax < input.monthlyAverageIncome * 0.3) {
    band = 'ámbar';
    humanMessage = `Pagar Hacienda te deja con poco margen. Sigue separando.`;
  } else {
    band = 'verde';
    humanMessage = `Trimestre cubierto: tienes caja para pagar Hacienda sin apuros.`;
  }

  const card: MetricCard = {
    id: 'taxThisQuarter',
    label: 'Trimestre fiscal',
    formattedValue: fmtEur(amount),
    rawValue: amount,
    band,
    humanMessage,
  };
  if (suggestedAction) card.suggestedAction = suggestedAction;
  return card;
}

function topClientConcentration(input: BusinessSnapshotInput): MetricCard {
  const pct = input.topClientPctOfYear;
  let band: Band = 'verde';
  let humanMessage = '';
  let suggestedAction: string | undefined;

  if (pct > 70) {
    band = 'rojo';
    humanMessage = `${input.topClientName ?? 'Tu top cliente'} es el ${pct.toFixed(0)}% de tu facturación. Si se va, te quedas sin negocio.`;
    suggestedAction =
      'Empieza a diversificar — busca 2-3 clientes nuevos como prioridad estratégica.';
  } else if (pct > 50) {
    band = 'ámbar';
    humanMessage = `Tu top cliente es el ${pct.toFixed(0)}% — alta dependencia. Vigila la relación.`;
  } else {
    band = 'verde';
    humanMessage = `Tu cartera de clientes está diversificada (top ${pct.toFixed(0)}%). Sigue así.`;
  }

  const card: MetricCard = {
    id: 'topClientConcentration',
    label: 'Top cliente',
    formattedValue: `${pct.toFixed(0)}%`,
    rawValue: pct,
    band,
    humanMessage,
  };
  if (suggestedAction) card.suggestedAction = suggestedAction;
  return card;
}

function overallFrom(cards: MetricCard[]): Band {
  if (cards.some((c) => c.band === 'rojo')) return 'rojo';
  if (cards.some((c) => c.band === 'ámbar')) return 'ámbar';
  return 'verde';
}

export function buildBusinessSnapshot(input: BusinessSnapshotInput): BusinessSnapshotOutput {
  const cards: MetricCard[] = [
    cashflow30d(input),
    taxThisQuarter(input),
    topClientConcentration(input),
  ];
  return {
    cards,
    overallBand: overallFrom(cards),
    generatedAt: new Date().toISOString(),
  };
}
