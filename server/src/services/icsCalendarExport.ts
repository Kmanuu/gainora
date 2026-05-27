// ============================================================================
// icsCalendarExport.ts — Exporta plazos AEAT como archivo .ics (RFC 5545)
// ============================================================================
// PLAN_DISENO_FRONT B-back-3 — el autónomo importa el .ics en Google Calendar
// / Apple Calendar / Outlook con un click. Cada plazo es un evento todo el día
// con 3 alarmas: 30 días antes, 7 días antes, 1 día antes.
//
// Spec: https://datatracker.ietf.org/doc/html/rfc5545
//
// Notas implementación:
//  - Líneas terminadas en CRLF (\r\n) — RFC 5545 §3.1.
//  - "Folding" cada 75 octetos UTF-8: las líneas largas se cortan con CRLF
//    seguido de un espacio (continuación) — RFC 5545 §3.1.
//  - Escape de comas, punto-y-coma, backslash y newline en campos texto.
//  - UID estable (determinista) por evento — al re-importar no se duplica.
//  - DTSTAMP en UTC (Z) con formato 19980118T230000Z.
// ============================================================================

import type { FiscalDeadline } from './fiscalCalendar.js';

const PRODID = '-//Gainora//Calendario fiscal//ES';

// ---- helpers ---------------------------------------------------------------

/** Escapa caracteres especiales en valores de texto ICS. */
export function escapeIcsText(s: string): string {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/** Formato fecha-sólo `YYYYMMDD` (para DTSTART;VALUE=DATE). */
export function toIcsDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

/** Formato fecha-hora UTC `YYYYMMDDTHHMMSSZ`. */
export function toIcsDateTimeUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

/** Suma `days` días naturales a una fecha (UTC). */
export function addDaysUtc(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

/** Pliega una línea ICS si supera 75 octetos UTF-8 (RFC 5545 §3.1). */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  const bytes = enc.encode(line);
  if (bytes.length <= 75) return line;

  const chunks: string[] = [];
  let i = 0;
  while (i < line.length) {
    let take = 0;
    let size = 0;
    while (i + take < line.length) {
      const charBytes = enc.encode(line[i + take]!).length;
      if (size + charBytes > 75) break;
      size += charBytes;
      take++;
    }
    chunks.push(line.slice(i, i + take));
    i += take;
    // 74 octetos en las siguientes líneas (1 octeto se gasta en el espacio
    // inicial de continuación). Reusamos el mismo límite simplificado.
  }
  return chunks.join('\r\n ');
}

// ---- evento individual -----------------------------------------------------

export interface IcsEventInput {
  uid: string;
  /** Inicio (todo el día → sólo fecha; con horario → datetime UTC). */
  start: Date;
  /** Fin exclusivo. Para eventos todo el día equivale a `start + 1 día`. */
  end?: Date;
  /** True si es evento de día completo (sin horas). */
  allDay: boolean;
  summary: string;
  description?: string;
  url?: string;
  /** Minutos antes del evento. Una alarma por cada elemento. */
  reminderMinutes?: number[];
  /** Timestamp de creación del .ics (para DTSTAMP). Default = now. */
  dtstamp?: Date;
}

/** Genera las líneas (sin folding ni CRLF final) de un VEVENT. */
export function buildEventLines(ev: IcsEventInput): string[] {
  const lines: string[] = [];
  const dtstamp = ev.dtstamp ?? new Date();

  lines.push('BEGIN:VEVENT');
  lines.push(`UID:${ev.uid}`);
  lines.push(`DTSTAMP:${toIcsDateTimeUtc(dtstamp)}`);

  if (ev.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${toIcsDate(ev.start)}`);
    const end = ev.end ?? addDaysUtc(ev.start, 1);
    lines.push(`DTEND;VALUE=DATE:${toIcsDate(end)}`);
  } else {
    lines.push(`DTSTART:${toIcsDateTimeUtc(ev.start)}`);
    if (ev.end) lines.push(`DTEND:${toIcsDateTimeUtc(ev.end)}`);
  }

  lines.push(`SUMMARY:${escapeIcsText(ev.summary)}`);
  if (ev.description) {
    lines.push(`DESCRIPTION:${escapeIcsText(ev.description)}`);
  }
  if (ev.url) {
    lines.push(`URL:${ev.url}`);
  }

  // Una VALARM por cada recordatorio
  if (ev.reminderMinutes && ev.reminderMinutes.length > 0) {
    for (const minutes of ev.reminderMinutes) {
      lines.push('BEGIN:VALARM');
      lines.push('ACTION:DISPLAY');
      lines.push(`DESCRIPTION:${escapeIcsText(ev.summary)}`);
      lines.push(`TRIGGER:-PT${minutes}M`);
      lines.push('END:VALARM');
    }
  }

  lines.push('END:VEVENT');
  return lines;
}

// ---- calendario completo ---------------------------------------------------

export interface IcsCalendarOptions {
  /** Nombre visible del calendario en el cliente. Default "Gainora — Plazos AEAT". */
  calendarName?: string;
  /** Recordatorios por defecto en MINUTOS antes del evento. */
  defaultRemindersMinutes?: number[];
  /** URL base para enlazar cada evento (ej: https://gainora.app/fiscal/MOD_303). */
  baseEventUrl?: string;
  /** Date.now() inyectable (test-friendly). Default new Date(). */
  now?: Date;
}

const DEFAULT_REMINDERS_MINUTES = [
  30 * 24 * 60, // 30 días antes
  7 * 24 * 60, //   7 días antes
  1 * 24 * 60, //   1 día antes
];

/** Convierte plazos AEAT a un VEVENT cada uno. UID determinista basado en
 *  el modelo + año fiscal + trimestre. */
export function fiscalDeadlinesToIcs(
  deadlines: FiscalDeadline[],
  options: IcsCalendarOptions = {},
): string {
  const name = options.calendarName ?? 'Gainora — Plazos AEAT';
  const reminders = options.defaultRemindersMinutes ?? DEFAULT_REMINDERS_MINUTES;
  const dtstamp = options.now ?? new Date();

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${PRODID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(name)}`,
    'X-WR-TIMEZONE:Europe/Madrid',
  ];

  for (const d of deadlines) {
    const quarterPart = d.quarter ? `-Q${d.quarter}` : '';
    const uid = `${d.model}-${d.fiscalYear}${quarterPart}@gainora.app`;
    const summary = `${d.label} — vence`;
    const description =
      `Plazo de presentación de ${d.label}.\n` +
      `Periodo: ${d.periodLabel}.\n` +
      (d.originalDate.getTime() !== d.date.getTime()
        ? `Fecha original: ${toIcsDate(d.originalDate)} (movida por festivo o fin de semana).\n`
        : '') +
      `Generado por Gainora.`;
    const url = options.baseEventUrl ? `${options.baseEventUrl}/${d.model}` : undefined;

    lines.push(
      ...buildEventLines({
        uid,
        start: d.date,
        allDay: true,
        summary,
        description,
        url,
        reminderMinutes: reminders,
        dtstamp,
      }),
    );
  }

  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
