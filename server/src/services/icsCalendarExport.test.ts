import { describe, it, expect } from 'vitest';
import {
  escapeIcsText,
  toIcsDate,
  toIcsDateTimeUtc,
  addDaysUtc,
  foldLine,
  buildEventLines,
  fiscalDeadlinesToIcs,
} from './icsCalendarExport.js';
import type { FiscalDeadline } from './fiscalCalendar.js';

describe('escapeIcsText', () => {
  it('escapa coma, punto y coma, backslash y newline', () => {
    expect(escapeIcsText('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
  });
  it('texto plano sin cambios', () => {
    expect(escapeIcsText('Modelo 303 vence')).toBe('Modelo 303 vence');
  });
  it('CRLF también se convierte', () => {
    expect(escapeIcsText('a\r\nb')).toBe('a\\nb');
  });
});

describe('toIcsDate', () => {
  it('formato YYYYMMDD UTC', () => {
    expect(toIcsDate(new Date(Date.UTC(2026, 0, 30)))).toBe('20260130');
    expect(toIcsDate(new Date(Date.UTC(2026, 11, 31)))).toBe('20261231');
    expect(toIcsDate(new Date(Date.UTC(2026, 1, 5)))).toBe('20260205');
  });
});

describe('toIcsDateTimeUtc', () => {
  it('formato YYYYMMDDTHHMMSSZ', () => {
    expect(toIcsDateTimeUtc(new Date(Date.UTC(2026, 4, 25, 14, 30, 0)))).toBe('20260525T143000Z');
  });
  it('padding a 2 dígitos en horas/minutos/segundos', () => {
    expect(toIcsDateTimeUtc(new Date(Date.UTC(2026, 0, 1, 0, 0, 5)))).toBe('20260101T000005Z');
  });
});

describe('addDaysUtc', () => {
  it('suma días naturales', () => {
    const start = new Date(Date.UTC(2026, 0, 30));
    expect(toIcsDate(addDaysUtc(start, 1))).toBe('20260131');
    expect(toIcsDate(addDaysUtc(start, 2))).toBe('20260201');
    expect(toIcsDate(addDaysUtc(start, 32))).toBe('20260303');
  });
  it('no muta el original', () => {
    const start = new Date(Date.UTC(2026, 0, 30));
    addDaysUtc(start, 5);
    expect(toIcsDate(start)).toBe('20260130');
  });
});

describe('foldLine', () => {
  it('líneas cortas pasan sin cambios', () => {
    const short = 'SUMMARY:Hola';
    expect(foldLine(short)).toBe(short);
  });
  it('líneas >75 octetos se pliegan con CRLF + espacio', () => {
    const long = 'X'.repeat(150);
    const folded = foldLine(long);
    expect(folded).toContain('\r\n ');
    // Al desplegarse (quitando "\r\n ") debe coincidir
    expect(folded.split('\r\n ').join('')).toBe(long);
  });
  it('caracteres multi-byte cuentan en octetos', () => {
    // Tildes y eñes son 2 octetos en UTF-8
    const line = 'á'.repeat(50); // 100 octetos
    const folded = foldLine(line);
    expect(folded).toContain('\r\n ');
  });
});

describe('buildEventLines', () => {
  it('todo el día genera DTSTART;VALUE=DATE y DTEND auto', () => {
    const lines = buildEventLines({
      uid: 'test@gainora',
      start: new Date(Date.UTC(2026, 3, 20)),
      allDay: true,
      summary: 'Plazo',
      dtstamp: new Date(Date.UTC(2026, 0, 1, 12, 0, 0)),
    });
    expect(lines).toContain('BEGIN:VEVENT');
    expect(lines).toContain('END:VEVENT');
    expect(lines).toContain('UID:test@gainora');
    expect(lines).toContain('DTSTART;VALUE=DATE:20260420');
    expect(lines).toContain('DTEND;VALUE=DATE:20260421');
    expect(lines).toContain('DTSTAMP:20260101T120000Z');
    expect(lines).toContain('SUMMARY:Plazo');
  });

  it('emite VALARMs con TRIGGER en minutos negativos', () => {
    const lines = buildEventLines({
      uid: 'x',
      start: new Date(Date.UTC(2026, 3, 20)),
      allDay: true,
      summary: 'X',
      reminderMinutes: [60, 1440],
    });
    expect(lines.filter((l) => l === 'BEGIN:VALARM').length).toBe(2);
    expect(lines).toContain('TRIGGER:-PT60M');
    expect(lines).toContain('TRIGGER:-PT1440M');
  });

  it('escapa caracteres especiales en summary y description', () => {
    const lines = buildEventLines({
      uid: 'x',
      start: new Date(Date.UTC(2026, 3, 20)),
      allDay: true,
      summary: 'Plazo, IVA',
      description: 'Línea1\nLínea2; con; semicolons',
    });
    expect(lines.find((l) => l.startsWith('SUMMARY:'))).toBe('SUMMARY:Plazo\\, IVA');
    expect(lines.find((l) => l.startsWith('DESCRIPTION:'))).toBe(
      'DESCRIPTION:Línea1\\nLínea2\\; con\\; semicolons',
    );
  });

  it('sin all-day y con end emite DTEND con horario', () => {
    const lines = buildEventLines({
      uid: 'x',
      start: new Date(Date.UTC(2026, 3, 20, 10, 0, 0)),
      end: new Date(Date.UTC(2026, 3, 20, 11, 0, 0)),
      allDay: false,
      summary: 'Reunión',
    });
    expect(lines).toContain('DTSTART:20260420T100000Z');
    expect(lines).toContain('DTEND:20260420T110000Z');
  });
});

describe('fiscalDeadlinesToIcs', () => {
  const deadlines: FiscalDeadline[] = [
    {
      date: new Date(Date.UTC(2026, 3, 20)),
      originalDate: new Date(Date.UTC(2026, 3, 20)),
      model: 'MOD_303',
      label: 'Modelo 303 Q1 2026',
      periodLabel: 'enero-marzo 2026',
      fiscalYear: 2026,
      quarter: 1,
    },
    {
      date: new Date(Date.UTC(2027, 0, 30)),
      originalDate: new Date(Date.UTC(2027, 0, 30)),
      model: 'MOD_390',
      label: 'Modelo 390 2026',
      periodLabel: 'año 2026',
      fiscalYear: 2026,
      quarter: null,
    },
  ];

  it('envoltorio VCALENDAR correcto', () => {
    const ics = fiscalDeadlinesToIcs(deadlines, {
      now: new Date(Date.UTC(2026, 0, 1, 12, 0, 0)),
    });
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('VERSION:2.0');
    expect(ics).toContain('PRODID:-//Gainora//Calendario fiscal//ES');
    expect(ics).toContain('CALSCALE:GREGORIAN');
    expect(ics).toContain('X-WR-CALNAME:Gainora — Plazos AEAT');
    expect(ics).toContain('X-WR-TIMEZONE:Europe/Madrid');
  });

  it('un VEVENT por plazo con UID determinista', () => {
    const ics = fiscalDeadlinesToIcs(deadlines);
    expect(ics).toContain('UID:MOD_303-2026-Q1@gainora.app');
    expect(ics).toContain('UID:MOD_390-2026@gainora.app');
    expect(ics.match(/BEGIN:VEVENT/g)?.length).toBe(2);
    expect(ics.match(/END:VEVENT/g)?.length).toBe(2);
  });

  it('genera VALARM por defecto (3 recordatorios)', () => {
    const ics = fiscalDeadlinesToIcs([deadlines[0]!]);
    expect(ics.match(/BEGIN:VALARM/g)?.length).toBe(3);
    expect(ics).toContain('TRIGGER:-PT43200M'); // 30 días = 43200 min
    expect(ics).toContain('TRIGGER:-PT10080M'); // 7 días
    expect(ics).toContain('TRIGGER:-PT1440M'); //   1 día
  });

  it('reminders configurables', () => {
    const ics = fiscalDeadlinesToIcs([deadlines[0]!], {
      defaultRemindersMinutes: [60],
    });
    expect(ics.match(/BEGIN:VALARM/g)?.length).toBe(1);
    expect(ics).toContain('TRIGGER:-PT60M');
  });

  it('baseEventUrl genera URL por evento', () => {
    const ics = fiscalDeadlinesToIcs([deadlines[0]!], {
      baseEventUrl: 'https://gainora.app/fiscal',
    });
    expect(ics).toContain('URL:https://gainora.app/fiscal/MOD_303');
  });

  it('todas las líneas terminan en CRLF', () => {
    const ics = fiscalDeadlinesToIcs(deadlines);
    const lines = ics.split('\r\n');
    // La última línea siempre será '' por el split tras el CRLF final.
    expect(lines[lines.length - 1]).toBe('');
    // Ninguna línea contiene LF suelto (sólo CRLF se separaron arriba).
    for (const line of lines) {
      expect(line.includes('\n')).toBe(false);
    }
  });

  it('lista vacía produce calendario válido sin eventos', () => {
    const ics = fiscalDeadlinesToIcs([]);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('END:VCALENDAR');
    expect(ics.match(/BEGIN:VEVENT/g)).toBeNull();
  });
});
