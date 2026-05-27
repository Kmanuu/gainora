import { useState, useMemo } from 'react';
import LabPageShell from './LabPageShell';
import {
  getHolidays,
  isHoliday,
  isWeekend,
  nextBusinessDay,
  type Region,
} from '@/lib/insights/nationalAndRegionalHolidays';
import SegmentedControl from '@/components/ui/SegmentedControl';
import Pill from '@/components/ui/Pill';
import DescriptionList from '@/components/ui/DescriptionList';

const REGIONS: Array<{ value: Region; label: string }> = [
  { value: 'MADRID', label: 'Madrid' },
  { value: 'CATALUNA', label: 'Cataluña' },
  { value: 'VALENCIA', label: 'C. Valenciana' },
  { value: 'ANDALUCIA', label: 'Andalucía' },
  { value: 'PAIS_VASCO', label: 'País Vasco' },
];

export default function HolidaysLabPage() {
  const [region, setRegion] = useState<Region>('MADRID');
  const holidays = useMemo(() => Array.from(getHolidays(2026, region)).sort(), [region]);

  const sample = '2026-05-25';
  const nextBd = useMemo(() => nextBusinessDay('2026-04-03', region), [region]);

  return (
    <LabPageShell
      title="Festivos ES 2026"
      category="Fiscal"
      description="Festivos nacionales + autonómicos. La AEAT traslada plazos al siguiente día hábil si caen en festivo del domicilio fiscal."
    >
      <div>
        <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">Comunidad</label>
        <SegmentedControl
          value={region}
          onChange={(v) => setRegion(v as Region)}
          options={REGIONS}
          size="sm"
        />
      </div>

      <DescriptionList
        layout="inline"
        items={[
          {
            label: 'Total festivos en 2026',
            value: (
              <Pill tone="blue" size="sm">
                {holidays.length} días
              </Pill>
            ),
          },
          {
            label: 'Hoy (25/05/2026) es',
            value: isWeekend(sample)
              ? 'Fin de semana'
              : isHoliday(sample, region)
                ? 'Festivo'
                : 'Día hábil ✓',
          },
          {
            label: 'Viernes Santo 03/04 + sgte hábil',
            value: <span className="font-mono">{nextBd}</span>,
          },
        ]}
      />

      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
        <h3 className="text-[14px] font-semibold mb-3">Calendario {region}</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
          {holidays.map((d) => {
            const date = new Date(d + 'T00:00:00Z');
            const weekday = date.toLocaleDateString('es-ES', { weekday: 'short', timeZone: 'UTC' });
            return (
              <div key={d} className="p-3 bg-[var(--color-surface-alt)] rounded-[10px] text-center">
                <p className="font-mono text-[12.5px] font-semibold">{d}</p>
                <p className="text-[11px] text-[var(--color-text-tertiary)] uppercase mt-1">
                  {weekday}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </LabPageShell>
  );
}
