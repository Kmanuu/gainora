// ============================================================================
// nationalAndRegionalHolidays.ts — Festivos ES nacionales + autonómicos 2026
// ============================================================================
// AEAT considera el DOMICILIO FISCAL del contribuyente para mover plazos.
// Si la fecha cae en festivo local de la comunidad/provincia, se traslada
// al siguiente día hábil. Fuente oficial: RD anual + Resolución MINISTERIO
// TRABAJO + decretos autonómicos.
//
// 2026 — Festivos nacionales fijos (los que NO se mueven año a año):
//   01-01 Año Nuevo, 01-06 Reyes, 05-01 Trabajo, 08-15 Asunción,
//   10-12 Hispanidad, 11-01 Todos Santos, 12-06 Constitución,
//   12-08 Inmaculada, 12-25 Navidad.
//
// 2026 nacionales movibles (calendario gregoriano):
//   03-19 San José (algunas CCAA), 04-02 Jueves Santo (no nacional),
//   04-03 Viernes Santo (nacional), 04-06 Lunes Pascua (algunas CCAA).
//
// Por simplicidad este módulo mantiene los nacionales fijos (mismos cada año)
// y un mapa AUTONÓMICO 2026 conocido. Cualquier año nuevo se ampliará aquí.
// ============================================================================

export type Region =
  | 'MADRID'
  | 'CATALUNA'
  | 'VALENCIA'
  | 'ANDALUCIA'
  | 'PAIS_VASCO'
  | 'GALICIA'
  | 'NAVARRA'
  | 'CANARIAS'
  | 'BALEARES'
  | 'ARAGON'
  | 'CASTILLA_LEON'
  | 'CASTILLA_MANCHA'
  | 'EXTREMADURA'
  | 'MURCIA'
  | 'ASTURIAS'
  | 'CANTABRIA'
  | 'LA_RIOJA'
  | 'CEUTA'
  | 'MELILLA';

const FIXED_NATIONAL_2026 = [
  '2026-01-01', // Año Nuevo
  '2026-01-06', // Reyes
  '2026-04-03', // Viernes Santo
  '2026-05-01', // Trabajo
  '2026-08-15', // Asunción
  '2026-10-12', // Hispanidad
  '2026-11-01', // Todos Santos (cae domingo, se traslada al lunes 02 en algunas CCAA)
  '2026-12-06', // Constitución
  '2026-12-08', // Inmaculada
  '2026-12-25', // Navidad
];

const REGIONAL_2026: Record<Region, string[]> = {
  MADRID: ['2026-03-19', '2026-05-02', '2026-05-15', '2026-11-09'],
  CATALUNA: ['2026-04-06', '2026-06-24', '2026-09-11', '2026-12-26'],
  VALENCIA: ['2026-03-19', '2026-04-06', '2026-10-09'],
  ANDALUCIA: ['2026-02-28', '2026-04-02', '2026-04-06'],
  PAIS_VASCO: ['2026-04-02', '2026-04-06', '2026-07-25', '2026-10-25'],
  GALICIA: ['2026-04-02', '2026-05-17', '2026-07-25'],
  NAVARRA: ['2026-04-02', '2026-04-06'],
  CANARIAS: ['2026-05-30', '2026-04-02', '2026-04-06'],
  BALEARES: ['2026-03-01', '2026-04-06'],
  ARAGON: ['2026-04-23', '2026-04-06'],
  CASTILLA_LEON: ['2026-04-23', '2026-04-02'],
  CASTILLA_MANCHA: ['2026-05-31', '2026-04-02'],
  EXTREMADURA: ['2026-09-08', '2026-04-02'],
  MURCIA: ['2026-06-09', '2026-04-02'],
  ASTURIAS: ['2026-09-08', '2026-04-02'],
  CANTABRIA: ['2026-07-28', '2026-09-15'],
  LA_RIOJA: ['2026-06-09', '2026-04-02'],
  CEUTA: ['2026-06-13', '2026-08-15'],
  MELILLA: ['2026-09-17', '2026-04-02'],
};

/** Conjunto de fechas festivas ISO YYYY-MM-DD para el año + región dada. */
export function getHolidays(year: number, region?: Region): Set<string> {
  if (year !== 2026) {
    // Para otros años sólo devolvemos los nacionales fijos (calculables).
    const fixed = ['01-01', '01-06', '05-01', '08-15', '10-12', '11-01', '12-06', '12-08', '12-25'];
    const set = new Set<string>();
    for (const md of fixed) set.add(`${year}-${md}`);
    return set;
  }
  const set = new Set<string>(FIXED_NATIONAL_2026);
  if (region) {
    for (const d of REGIONAL_2026[region] ?? []) set.add(d);
  }
  return set;
}

/** Devuelve true si esa fecha es festivo en la región dada. */
export function isHoliday(dateIso: string, region?: Region): boolean {
  const year = parseInt(dateIso.slice(0, 4), 10);
  return getHolidays(year, region).has(dateIso);
}

/** Devuelve true si es sábado o domingo. */
export function isWeekend(dateIso: string): boolean {
  const d = new Date(dateIso + 'T00:00:00Z').getUTCDay();
  return d === 0 || d === 6;
}

/** Devuelve la siguiente fecha hábil (no fin de semana, no festivo) ≥ dateIso. */
export function nextBusinessDay(dateIso: string, region?: Region): string {
  let cursor = dateIso;
  let safety = 0;
  while ((isWeekend(cursor) || isHoliday(cursor, region)) && safety < 30) {
    const d = new Date(cursor + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + 1);
    cursor = d.toISOString().slice(0, 10);
    safety++;
  }
  return cursor;
}

/** Cuenta días hábiles entre dos fechas. */
export function businessDaysBetween(from: string, to: string, region?: Region): number {
  if (from > to) return 0;
  let count = 0;
  let cursor = from;
  while (cursor <= to) {
    if (!isWeekend(cursor) && !isHoliday(cursor, region)) count++;
    const d = new Date(cursor + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + 1);
    cursor = d.toISOString().slice(0, 10);
  }
  return count;
}
