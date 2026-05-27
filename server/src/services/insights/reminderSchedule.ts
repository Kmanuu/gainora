// ============================================================================
// reminderSchedule.ts — Calendarización de recordatorios de cobro
// ============================================================================
// Dada una factura con vencimiento, devuelve la secuencia de emails de
// recordatorio que se deben enviar, con tono escalado:
//
//   - 5 días antes:   recordatorio amable
//   - Día del vto:    aviso neutral
//   - +3 días:        seguimiento educado
//   - +10 días:       seguimiento firme
//   - +20 días:       reclamación con interés legal por demora
//   - +30 días:       última comunicación antes de monitorio
//
// Cada item incluye: fecha, tono, plantilla, asunto, días offset.
// ============================================================================

export type ReminderTone = 'FRIENDLY' | 'NEUTRAL' | 'POLITE_FOLLOWUP' | 'FIRM' | 'LEGAL' | 'FINAL';

export interface ScheduledReminder {
  /** YYYY-MM-DD fecha programada. */
  scheduledFor: string;
  /** Días respecto al vencimiento (negativo = antes). */
  offsetDays: number;
  tone: ReminderTone;
  subject: string;
  bodyKey: string;
}

export interface ReminderScheduleInput {
  invoiceId: string;
  invoiceNumber: string;
  clientName: string;
  /** YYYY-MM-DD fecha de vencimiento. */
  dueDate: string;
  /** YYYY-MM-DD hoy. */
  today: string;
  /** Si la factura ya está pagada. Si true → sin recordatorios futuros. */
  isPaid?: boolean;
}

const SCHEDULE: Array<{
  offset: number;
  tone: ReminderTone;
  subjectFn: (n: string) => string;
  bodyKey: string;
}> = [
  {
    offset: -5,
    tone: 'FRIENDLY',
    subjectFn: (n) => `${n} — Recordatorio del vencimiento próximo`,
    bodyKey: 'reminder.friendly',
  },
  {
    offset: 0,
    tone: 'NEUTRAL',
    subjectFn: (n) => `${n} — Vence hoy`,
    bodyKey: 'reminder.due-today',
  },
  {
    offset: 3,
    tone: 'POLITE_FOLLOWUP',
    subjectFn: (n) => `Seguimiento: ${n} pendiente`,
    bodyKey: 'reminder.polite',
  },
  {
    offset: 10,
    tone: 'FIRM',
    subjectFn: (n) => `${n} — 10 días de retraso`,
    bodyKey: 'reminder.firm',
  },
  {
    offset: 20,
    tone: 'LEGAL',
    subjectFn: (n) => `${n} — Aviso legal por demora`,
    bodyKey: 'reminder.legal',
  },
  {
    offset: 30,
    tone: 'FINAL',
    subjectFn: (n) => `${n} — Última comunicación amistosa`,
    bodyKey: 'reminder.final',
  },
];

// ---- helpers --------------------------------------------------------------

function addDays(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// ---- API ------------------------------------------------------------------

export function buildReminderSchedule(input: ReminderScheduleInput): ScheduledReminder[] {
  if (input.isPaid) return [];

  const reminders: ScheduledReminder[] = [];
  for (const r of SCHEDULE) {
    const date = addDays(input.dueDate, r.offset);
    if (date < input.today) continue; // sólo futuras
    reminders.push({
      scheduledFor: date,
      offsetDays: r.offset,
      tone: r.tone,
      subject: r.subjectFn(input.invoiceNumber),
      bodyKey: r.bodyKey,
    });
  }
  return reminders;
}

/** Devuelve el próximo recordatorio (o null si ya pasaron todos). */
export function nextReminder(input: ReminderScheduleInput): ScheduledReminder | null {
  const all = buildReminderSchedule(input);
  return all[0] ?? null;
}
