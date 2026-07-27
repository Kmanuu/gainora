import { useState, useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { auditSeries } from '@/lib/insights/invoiceSeriesAutoNumbering';
import Pill from '@/components/ui/Pill';
import Banner from '@/components/ui/Banner';
import KpiTrend from '@/components/ui/KpiTrend';

const EXAMPLES = {
  ok: '2026/001\n2026/002\n2026/003\n2026/004',
  gap: '2026/001\n2026/002\n2026/005\n2026/006',
  dup: '2026/001\n2026/002\n2026/002\n2026/003',
  mixed: '2026/001\n2026/002\n2026/004\n2026/004\n2026/006',
};

export default function NumberingLabPage() {
  const [raw, setRaw] = useState(EXAMPLES.ok);
  const numbers = raw
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  const numbersKey = numbers.join('|');
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/preserve-manual-memoization
  const result = useMemo(() => auditSeries(numbers, 2026), [numbersKey]);

  return (
    <LabPageShell
      title="Numeración correlativa de facturas"
      category="Validación"
      description="Detecta gaps y duplicados en una serie de facturas (RD 1619/2012 exige correlatividad estricta) y sugiere el próximo número."
    >
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => setRaw(EXAMPLES.ok)}
          className="px-3 h-9 rounded-[8px] border border-[var(--color-border)] text-[13px]"
        >
          Serie limpia
        </button>
        <button
          onClick={() => setRaw(EXAMPLES.gap)}
          className="px-3 h-9 rounded-[8px] border border-[var(--color-border)] text-[13px]"
        >
          Con gap
        </button>
        <button
          onClick={() => setRaw(EXAMPLES.dup)}
          className="px-3 h-9 rounded-[8px] border border-[var(--color-border)] text-[13px]"
        >
          Con duplicado
        </button>
        <button
          onClick={() => setRaw(EXAMPLES.mixed)}
          className="px-3 h-9 rounded-[8px] border border-[var(--color-border)] text-[13px]"
        >
          Mezclado
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div>
          <h3 className="text-[14px] font-semibold mb-2">Series existentes (una por línea)</h3>
          <textarea
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            rows={10}
            className="w-full font-mono text-[13px] p-3 rounded-[8px] border border-[var(--color-border-medium)] bg-[var(--color-surface)]"
          />
        </div>
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <Pill tone={result.ok ? 'green' : 'red'}>{result.ok ? 'CORRECTA' : 'INCORRECTA'}</Pill>
            <span className="text-[13px] text-[var(--color-text-secondary)]">
              {result.count} facturas en la serie
            </span>
          </div>
          <KpiTrend
            label="Próximo número"
            value={<span className="font-mono">{result.nextFormatted}</span>}
          />
          {result.gaps.length > 0 && (
            <Banner variant="warning" title={`${result.gaps.length} gap(s) detectado(s)`}>
              Faltan: {result.gaps.map((g) => `2026/${String(g).padStart(3, '0')}`).join(', ')}
            </Banner>
          )}
          {result.duplicates.size > 0 && (
            <Banner variant="danger" title={`${result.duplicates.size} duplicado(s)`}>
              {[...result.duplicates.entries()]
                .map(([n, c]) => `2026/${String(n).padStart(3, '0')} ×${c}`)
                .join(', ')}
            </Banner>
          )}
          {result.ok && (
            <Banner variant="success">Serie correlativa válida según RD 1619/2012.</Banner>
          )}
        </div>
      </div>
    </LabPageShell>
  );
}
