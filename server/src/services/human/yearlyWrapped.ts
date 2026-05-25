// ============================================================================
// yearlyWrapped.ts — Resumen anual narrado tipo Spotify Wrapped fiscal
// ============================================================================
// PLAN_UNICIDAD Ola U12.2 — "tío" idea: cada 31 de diciembre el usuario
// recibe un audio narrado de 60s "Manuel, este año facturaste 47.230€, fue
// 12% más que el año pasado, tu mejor mes fue septiembre con 8.400€..."
// Spotify Wrapped pero fiscal. Viral natural.
//
// Función pura: produce un script narrativo + datos visuales.
// El TTS lo monta el frontend (browser SpeechSynthesis o ElevenLabs free).
// ============================================================================

export interface YearlyWrappedInput {
  /** Año cerrado */
  year: number;
  /** Nombre del usuario para personalizar */
  userName: string;
  /** Facturación neta total del año */
  netIncome: number;
  /** Facturación neta del año anterior (para comparativa) */
  previousYearNetIncome: number | null;
  /** Mes con más facturación: 1-12 */
  bestMonth: number;
  /** Importe del mejor mes */
  bestMonthAmount: number;
  /** Mes con menos facturación */
  worstMonth: number;
  /** Importe del peor mes */
  worstMonthAmount: number;
  /** Número total de facturas emitidas */
  totalInvoices: number;
  /** Número total de clientes únicos */
  uniqueClients: number;
  /** Top cliente y su % */
  topClient: { name: string; pctOfTotal: number };
  /** Total IRPF retenido por clientes */
  totalIrpfWithheld: number;
  /** Total IVA repercutido */
  totalVatCollected: number;
  /** Gastos deducibles totales */
  totalDeductibleExpenses: number;
}

export interface NarrativeSegment {
  /** ID estable */
  id: string;
  /** Texto a narrar */
  text: string;
  /** Duración estimada en segundos */
  estimatedSeconds: number;
  /** Visual asociado para el frontend (banner, número grande, gráfico) */
  visual:
    | { kind: 'big-number'; value: string; label: string }
    | { kind: 'comparison'; thisYear: string; lastYear: string; deltaPct: number }
    | { kind: 'leaderboard'; items: Array<{ label: string; value: string }> }
    | { kind: 'plain' };
}

export interface YearlyWrappedOutput {
  segments: NarrativeSegment[];
  /** Texto completo para TTS plano */
  fullNarration: string;
  /** Duración total estimada en segundos */
  totalSeconds: number;
}

const MONTH_NAMES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

function eur(n: number): string {
  return `${Math.round(n).toLocaleString('es-ES')} euros`;
}

function pct(value: number, total: number): string {
  if (total === 0) return '0%';
  return `${Math.round((value / total) * 100)}%`;
}

function estimateSeconds(text: string): number {
  // ~150 palabras por minuto = 2.5 palabras/seg
  const words = text.split(/\s+/).length;
  return Math.ceil(words / 2.5);
}

export function buildYearlyWrapped(input: YearlyWrappedInput): YearlyWrappedOutput {
  const segments: NarrativeSegment[] = [];

  // 1. Apertura
  const openingText = `Hola ${input.userName}. Bienvenido a tu resumen fiscal del año ${input.year}. Vamos a hacer un repaso rápido.`;
  segments.push({
    id: 'opening',
    text: openingText,
    estimatedSeconds: estimateSeconds(openingText),
    visual: { kind: 'plain' },
  });

  // 2. Facturación total
  const totalText = `Este año facturaste ${eur(input.netIncome)} netos. ${
    input.totalInvoices === 1 ? 'Emitiste una factura.' : `Emitiste ${input.totalInvoices} facturas`
  } a ${input.uniqueClients === 1 ? 'un cliente' : `${input.uniqueClients} clientes distintos`}.`;
  segments.push({
    id: 'total',
    text: totalText,
    estimatedSeconds: estimateSeconds(totalText),
    visual: {
      kind: 'big-number',
      value: eur(input.netIncome),
      label: 'facturación neta',
    },
  });

  // 3. Comparativa con año anterior
  if (input.previousYearNetIncome && input.previousYearNetIncome > 0) {
    const delta =
      ((input.netIncome - input.previousYearNetIncome) / input.previousYearNetIncome) * 100;
    const deltaText =
      delta > 0
        ? `Esto es un ${Math.abs(delta).toFixed(0)}% más que el año pasado. Has crecido. Enhorabuena.`
        : delta < -1
          ? `Esto es un ${Math.abs(delta).toFixed(0)}% menos que el año pasado. No siempre se sube. Lo importante es entender por qué.`
          : `Más o menos lo mismo que el año pasado. Estabilidad.`;
    segments.push({
      id: 'compare-year',
      text: deltaText,
      estimatedSeconds: estimateSeconds(deltaText),
      visual: {
        kind: 'comparison',
        thisYear: eur(input.netIncome),
        lastYear: eur(input.previousYearNetIncome),
        deltaPct: Math.round(delta),
      },
    });
  }

  // 4. Mejor mes
  const bestText = `Tu mejor mes fue ${MONTH_NAMES[input.bestMonth - 1]} con ${eur(
    input.bestMonthAmount,
  )}. ${
    input.bestMonthAmount > input.worstMonthAmount * 3
      ? 'Mucha estacionalidad — vale la pena reservar más en los meses fuertes.'
      : ''
  }`;
  segments.push({
    id: 'best-month',
    text: bestText.trim(),
    estimatedSeconds: estimateSeconds(bestText),
    visual: {
      kind: 'big-number',
      value: MONTH_NAMES[input.bestMonth - 1]!,
      label: `${eur(input.bestMonthAmount)} en tu mejor mes`,
    },
  });

  // 5. Top cliente
  if (input.topClient.pctOfTotal > 0) {
    const concentrationWarning =
      input.topClient.pctOfTotal > 70
        ? ' Vigila la concentración — más del 70% en un cliente es frágil.'
        : input.topClient.pctOfTotal > 50
          ? ' Tu top cliente es importante — quizás conviene diversificar.'
          : '';
    const topText = `Tu cliente más importante fue ${input.topClient.name}, que representó el ${Math.round(input.topClient.pctOfTotal)}% de tu facturación.${concentrationWarning}`;
    segments.push({
      id: 'top-client',
      text: topText,
      estimatedSeconds: estimateSeconds(topText),
      visual: {
        kind: 'leaderboard',
        items: [
          {
            label: input.topClient.name,
            value: `${Math.round(input.topClient.pctOfTotal)}%`,
          },
        ],
      },
    });
  }

  // 6. Cifras fiscales
  const fiscalText = `Has cobrado ${eur(
    input.totalVatCollected,
  )} de IVA — no es tuyo, es de Hacienda. Tus clientes te retuvieron ${eur(
    input.totalIrpfWithheld,
  )} de IRPF, que ya está adelantado para tu próxima renta.`;
  segments.push({
    id: 'fiscal',
    text: fiscalText,
    estimatedSeconds: estimateSeconds(fiscalText),
    visual: {
      kind: 'leaderboard',
      items: [
        { label: 'IVA repercutido', value: eur(input.totalVatCollected) },
        { label: 'IRPF retenido', value: eur(input.totalIrpfWithheld) },
        { label: 'Gastos deducibles', value: eur(input.totalDeductibleExpenses) },
      ],
    },
  });

  // 7. Cierre
  const closingText = `Gracias por hacer ${input.year} con Gainora. Que ${input.year + 1} sea aún mejor. Hasta pronto.`;
  segments.push({
    id: 'closing',
    text: closingText,
    estimatedSeconds: estimateSeconds(closingText),
    visual: { kind: 'plain' },
  });

  const fullNarration = segments.map((s) => s.text).join(' ');
  const totalSeconds = segments.reduce((s, x) => s + x.estimatedSeconds, 0);

  return { segments, fullNarration, totalSeconds };
}
