// ============================================================================
// fiscalCalendar.ts — Plazos AEAT del año fiscal
// ============================================================================
// Devuelve los plazos AEAT relevantes para autónomos en estimación directa.
// Cierra V1.8 del roadmap maestro: 3 visiones lo respaldan (Elena obligatorio,
// Adriana ansiedad, Diego "vende demos").
//
// Reglas de fechas AEAT:
// - Modelos trimestrales (303, 130, 111, 115, 349): día 20 del mes siguiente
//   al fin del trimestre. Q4 va al 30 de enero del año siguiente.
// - Modelo 390 (resumen anual IVA): 30 enero año siguiente.
// - Modelo 347 (operaciones con terceros >3005,06€): 28 febrero año siguiente.
// - Modelo 184 (atribución rentas): 28 febrero año siguiente.
// - Modelo 100 (renta IRPF): 30 junio año en curso (campaña abril-junio).
//
// Si el plazo cae en sábado, domingo o festivo nacional, se traslada al
// siguiente día hábil. Por simplicidad NO contemplamos festivos autonómicos
// aquí — solo nacionales fijos. El autónomo medio presenta unos días antes
// y este margen es defensible.
// ============================================================================

export type FiscalModelKey =
  | 'MOD_303'
  | 'MOD_130'
  | 'MOD_111'
  | 'MOD_115'
  | 'MOD_349'
  | 'MOD_390'
  | 'MOD_347'
  | 'MOD_184'
  | 'MOD_100';

export interface FiscalDeadline {
  /** Fecha límite oficial (ya ajustada a día hábil). */
  date: Date;
  /** Fecha límite "teórica" sin ajuste de festivos (informativo). */
  originalDate: Date;
  model: FiscalModelKey;
  /** "Modelo 303 Q2 2026", "Modelo 390 2025", etc. */
  label: string;
  /** Periodo cubierto en lenguaje humano. */
  periodLabel: string;
  /** Año fiscal al que pertenece la declaración. */
  fiscalYear: number;
  /** 1-4 si trimestral, null si anual. */
  quarter: 1 | 2 | 3 | 4 | null;
}

const MODEL_LABEL: Record<FiscalModelKey, string> = {
  MOD_303: 'Modelo 303',
  MOD_130: 'Modelo 130',
  MOD_111: 'Modelo 111',
  MOD_115: 'Modelo 115',
  MOD_349: 'Modelo 349',
  MOD_390: 'Modelo 390',
  MOD_347: 'Modelo 347',
  MOD_184: 'Modelo 184',
  MOD_100: 'Modelo 100',
};

/** Festivos nacionales fijos en España. Solo los que NO se mueven año a año.
 *  Si un plazo coincide con uno de estos, se desplaza al siguiente día hábil. */
const FIXED_NATIONAL_HOLIDAYS = [
  '01-01', // Año Nuevo
  '01-06', // Reyes
  '05-01', // Día del Trabajo
  '08-15', // Asunción
  '10-12', // Hispanidad
  '11-01', // Todos los Santos
  '12-06', // Constitución
  '12-08', // Inmaculada
  '12-25', // Navidad
];

function isWeekend(date: Date): boolean {
  const d = date.getUTCDay();
  return d === 0 || d === 6;
}

function isFixedHoliday(date: Date): boolean {
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return FIXED_NATIONAL_HOLIDAYS.includes(`${mm}-${dd}`);
}

/** Si la fecha cae en fin de semana o festivo nacional fijo, devuelve el
 *  siguiente día hábil. */
export function nextBusinessDay(date: Date): Date {
  const d = new Date(date.getTime());
  while (isWeekend(d) || isFixedHoliday(d)) {
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return d;
}

function periodLabelForQuarter(q: 1 | 2 | 3 | 4, year: number): string {
  const labels = ['enero-marzo', 'abril-junio', 'julio-septiembre', 'octubre-diciembre'];
  return `${labels[q - 1]} ${year}`;
}

/** Genera los plazos AEAT del año dado y del Q4 del año anterior (que se
 *  presenta en enero). `applicableModels` filtra qué modelos generar; si se
 *  omite, devuelve todos los modelos comunes para un autónomo en estimación
 *  directa profesional (303, 130, 390, 347, 100). */
export function getFiscalDeadlines(
  year: number,
  applicableModels?: FiscalModelKey[],
): FiscalDeadline[] {
  const applies = (m: FiscalModelKey) => !applicableModels || applicableModels.includes(m);
  const out: FiscalDeadline[] = [];

  // Trimestrales: Q1→20/abr/year, Q2→20/jul/year, Q3→20/oct/year, Q4→30/ene/year+1
  const quarterlyDays: { quarter: 1 | 2 | 3 | 4; month: number; day: number; year: number }[] = [
    { quarter: 1, month: 3, day: 20, year },
    { quarter: 2, month: 6, day: 20, year },
    { quarter: 3, month: 9, day: 20, year },
    { quarter: 4, month: 0, day: 30, year: year + 1 }, // enero del año siguiente
  ];

  for (const q of quarterlyDays) {
    const original = new Date(Date.UTC(q.year, q.month, q.day));
    const adjusted = nextBusinessDay(original);

    // Modelo 303
    if (applies('MOD_303')) {
      out.push({
        date: adjusted,
        originalDate: original,
        model: 'MOD_303',
        label: `${MODEL_LABEL.MOD_303} Q${q.quarter} ${year}`,
        periodLabel: periodLabelForQuarter(q.quarter, year),
        fiscalYear: year,
        quarter: q.quarter,
      });
    }
    // Modelo 130
    if (applies('MOD_130')) {
      out.push({
        date: adjusted,
        originalDate: original,
        model: 'MOD_130',
        label: `${MODEL_LABEL.MOD_130} Q${q.quarter} ${year}`,
        periodLabel: periodLabelForQuarter(q.quarter, year),
        fiscalYear: year,
        quarter: q.quarter,
      });
    }
    // Modelo 111
    if (applies('MOD_111')) {
      out.push({
        date: adjusted,
        originalDate: original,
        model: 'MOD_111',
        label: `${MODEL_LABEL.MOD_111} Q${q.quarter} ${year}`,
        periodLabel: periodLabelForQuarter(q.quarter, year),
        fiscalYear: year,
        quarter: q.quarter,
      });
    }
    // Modelo 115
    if (applies('MOD_115')) {
      out.push({
        date: adjusted,
        originalDate: original,
        model: 'MOD_115',
        label: `${MODEL_LABEL.MOD_115} Q${q.quarter} ${year}`,
        periodLabel: periodLabelForQuarter(q.quarter, year),
        fiscalYear: year,
        quarter: q.quarter,
      });
    }
    // Modelo 349 — mismo día 20 (algunos casos van mensuales pero el trimestral
    // es el común para autónomos pequeños).
    if (applies('MOD_349')) {
      out.push({
        date: adjusted,
        originalDate: original,
        model: 'MOD_349',
        label: `${MODEL_LABEL.MOD_349} Q${q.quarter} ${year}`,
        periodLabel: periodLabelForQuarter(q.quarter, year),
        fiscalYear: year,
        quarter: q.quarter,
      });
    }
  }

  // Anuales del año `year` (se presentan en `year + 1`)
  // Modelo 390 — 30 enero año+1, resumen anual IVA
  if (applies('MOD_390')) {
    const original = new Date(Date.UTC(year + 1, 0, 30));
    out.push({
      date: nextBusinessDay(original),
      originalDate: original,
      model: 'MOD_390',
      label: `${MODEL_LABEL.MOD_390} ${year}`,
      periodLabel: `año ${year}`,
      fiscalYear: year,
      quarter: null,
    });
  }
  // Modelo 347 — 28 febrero año+1, operaciones >3005,06€ con terceros
  if (applies('MOD_347')) {
    const original = new Date(Date.UTC(year + 1, 1, 28));
    out.push({
      date: nextBusinessDay(original),
      originalDate: original,
      model: 'MOD_347',
      label: `${MODEL_LABEL.MOD_347} ${year}`,
      periodLabel: `año ${year}`,
      fiscalYear: year,
      quarter: null,
    });
  }
  // Modelo 184 — 28 febrero año+1, atribución de rentas (comunidades bienes)
  if (applies('MOD_184')) {
    const original = new Date(Date.UTC(year + 1, 1, 28));
    out.push({
      date: nextBusinessDay(original),
      originalDate: original,
      model: 'MOD_184',
      label: `${MODEL_LABEL.MOD_184} ${year}`,
      periodLabel: `año ${year}`,
      fiscalYear: year,
      quarter: null,
    });
  }
  // Modelo 100 — 30 junio año+1, declaración renta IRPF
  if (applies('MOD_100')) {
    const original = new Date(Date.UTC(year + 1, 5, 30));
    out.push({
      date: nextBusinessDay(original),
      originalDate: original,
      model: 'MOD_100',
      label: `${MODEL_LABEL.MOD_100} ${year}`,
      periodLabel: `renta ${year}`,
      fiscalYear: year,
      quarter: null,
    });
  }

  return out.sort((a, b) => a.date.getTime() - b.date.getTime());
}

export interface UpcomingDeadlinesOptions {
  /** Cuántos días hacia adelante mirar. Default 30. */
  withinDays?: number;
  /** Modelos que aplican al tenant. Default todos los comunes. */
  applicableModels?: FiscalModelKey[];
  /** Filtrar plazos ya pasados respecto a `today`. Default true. */
  excludePast?: boolean;
}

/** Devuelve los plazos AEAT a partir de `today`, dentro de `withinDays`
 *  ordenados ascendentemente por fecha. Útil para el banner del dashboard. */
export function getUpcomingDeadlines(
  today: Date,
  options: UpcomingDeadlinesOptions = {},
): FiscalDeadline[] {
  const within = options.withinDays ?? 30;
  const excludePast = options.excludePast ?? true;
  const horizon = new Date(today.getTime());
  horizon.setUTCDate(horizon.getUTCDate() + within);

  // Cubrimos el año en curso y el anterior (para los anuales que se presentan
  // en enero/febrero del año en curso).
  const thisYear = today.getUTCFullYear();
  const candidates = [
    ...getFiscalDeadlines(thisYear - 1, options.applicableModels),
    ...getFiscalDeadlines(thisYear, options.applicableModels),
  ];

  return candidates.filter((d) => {
    if (d.date > horizon) return false;
    if (excludePast && d.date < today) return false;
    return true;
  });
}

/** Días naturales entre `from` y `to` (positivo si to es posterior). */
export function daysUntil(from: Date, to: Date): number {
  const MS_PER_DAY = 86_400_000;
  // Normalizamos a medianoche UTC para no contar horas parciales.
  const a = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
  const b = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate());
  return Math.round((b - a) / MS_PER_DAY);
}
