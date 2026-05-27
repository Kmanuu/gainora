import { useState, useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { buildReminderSchedule } from '@/lib/insights/reminderSchedule';
import Pill from '@/components/ui/Pill';
import Switch from '@/components/ui/Switch';

const TONE_COLORS = {
  FRIENDLY: 'green',
  NEUTRAL: 'blue',
  POLITE_FOLLOWUP: 'blue',
  FIRM: 'orange',
  LEGAL: 'red',
  FINAL: 'red',
} as const;

const TONE_LABELS = {
  FRIENDLY: '🟢 Amable',
  NEUTRAL: '⚪ Neutral',
  POLITE_FOLLOWUP: '🔵 Educado',
  FIRM: '🟠 Firme',
  LEGAL: '🔴 Legal',
  FINAL: '🔴 Final',
} as const;

export default function ReminderScheduleLabPage() {
  const today = new Date().toISOString().slice(0, 10);
  const addDays = (days: number) => {
    const d = new Date(today + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };

  const [dueDate, setDueDate] = useState(addDays(5));
  const [isPaid, setIsPaid] = useState(false);

  const reminders = useMemo(
    () =>
      buildReminderSchedule({
        invoiceId: 'inv-001',
        invoiceNumber: '2026/042',
        clientName: 'Acme S.L.',
        dueDate,
        today,
        isPaid,
      }),
    [dueDate, today, isPaid],
  );

  return (
    <LabPageShell
      title="Calendario de recordatorios"
      category="Comms"
      description="Dada una factura con vencimiento, genera la secuencia escalada de emails: amable → neutral → educado → firme → legal → final."
    >
      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] flex flex-col sm:flex-row gap-4 items-center">
        <div>
          <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
            Vencimiento
          </label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="h-9 px-3 rounded-[8px] border border-[var(--color-border-medium)] bg-[var(--color-surface)] text-[14px]"
          />
        </div>
        <Switch checked={isPaid} onChange={setIsPaid} label="Factura ya pagada" />
        <p className="text-[12.5px] text-[var(--color-text-tertiary)]">Hoy: {today}</p>
      </div>

      {reminders.length === 0 ? (
        <div className="p-5 bg-[var(--color-surface-alt)] rounded-[14px] text-center text-[var(--color-text-secondary)]">
          {isPaid
            ? 'Factura pagada — no se envían recordatorios.'
            : 'Sin recordatorios futuros (todos los plazos pasaron).'}
        </div>
      ) : (
        <div className="space-y-3">
          {reminders.map((r, i) => (
            <div
              key={i}
              className="p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] flex items-start gap-3"
            >
              <div className="shrink-0 w-14 text-center">
                <p className="text-[11px] text-[var(--color-text-tertiary)] uppercase">
                  {r.offsetDays >= 0 ? `+${r.offsetDays}d` : `${r.offsetDays}d`}
                </p>
                <p className="text-[14px] font-mono font-semibold">{r.scheduledFor}</p>
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <Pill tone={TONE_COLORS[r.tone]} size="sm">
                    {TONE_LABELS[r.tone]}
                  </Pill>
                  <span className="text-[11px] text-[var(--color-text-tertiary)] font-mono">
                    {r.bodyKey}
                  </span>
                </div>
                <p className="text-[13px] font-semibold">{r.subject}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </LabPageShell>
  );
}
