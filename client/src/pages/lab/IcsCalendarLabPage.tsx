import { useState, useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { fiscalDeadlinesToIcs } from '@/lib/insights/icsCalendarExport';
import { getFiscalDeadlines } from '@/lib/insights/fiscalCalendar';
import NumberInput from '@/components/ui/NumberInput';
import Button from '@/components/ui/Button';
import Banner from '@/components/ui/Banner';
import { Download } from 'lucide-react';

export default function IcsCalendarLabPage() {
  const [year, setYear] = useState(2026);
  const deadlines = useMemo(() => getFiscalDeadlines(year), [year]);
  const ics = useMemo(
    () =>
      fiscalDeadlinesToIcs(deadlines, {
        calendarName: `Gainora — Plazos AEAT ${year}`,
        baseEventUrl: 'https://gainora.app/fiscal',
      }),
    [deadlines, year],
  );

  function download() {
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gainora-plazos-${year}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <LabPageShell
      title="Calendario fiscal .ics"
      category="Fiscal"
      description="Exporta los plazos AEAT del año como archivo .ics importable en Google Calendar, Apple Calendar u Outlook con 3 alarmas pre-configuradas."
    >
      <div className="flex items-center gap-3">
        <label className="text-[13px] text-[var(--color-text-secondary)]">Año fiscal</label>
        <NumberInput value={year} onChange={setYear} min={2020} max={2030} step={1} decimals={0} />
        <Button onClick={download}>
          <Download className="w-4 h-4 mr-1.5" />
          Descargar .ics ({deadlines.length} plazos)
        </Button>
      </div>

      <Banner variant="info">
        El archivo incluye {deadlines.length} eventos del año {year}, con 3 alarmas cada uno (30/7/1
        días antes).
      </Banner>

      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
        <h3 className="text-[14px] font-semibold mb-3">Plazos {year}</h3>
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-[var(--color-text-tertiary)] border-b border-[var(--color-border)]">
              <th className="py-2 pr-3">Modelo</th>
              <th className="py-2 pr-3">Periodo</th>
              <th className="py-2 pr-3">Fecha original</th>
              <th className="py-2">Fecha ajustada</th>
            </tr>
          </thead>
          <tbody>
            {deadlines.map((d, i) => (
              <tr key={i} className="border-b border-[var(--color-border)]">
                <td className="py-2 pr-3 font-mono">{d.model}</td>
                <td className="py-2 pr-3 text-[var(--color-text-secondary)]">{d.periodLabel}</td>
                <td className="py-2 pr-3 font-mono text-[var(--color-text-tertiary)]">
                  {d.originalDate.toISOString().slice(0, 10)}
                </td>
                <td className="py-2 font-mono font-semibold">
                  {d.date.toISOString().slice(0, 10)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <details className="bg-[var(--color-surface-alt)] p-4 rounded-[10px]">
        <summary className="cursor-pointer text-[13px] font-medium">
          Ver archivo ICS generado (primeras 30 líneas)
        </summary>
        <pre className="text-[11px] font-mono mt-3 overflow-x-auto whitespace-pre">
          {ics.split('\r\n').slice(0, 30).join('\n')}
        </pre>
      </details>
    </LabPageShell>
  );
}
