import { useMemo, useState } from 'react';
import LabPageShell from './LabPageShell';
import { buildTimeline, type DocumentVersion } from '@/lib/insights/documentVersioning';
import { Avatar } from '@/components/ui/Avatar';
import TimeAgo from '@/components/ui/TimeAgo';
import Pill from '@/components/ui/Pill';

interface InvoiceDoc {
  number: string;
  amount: number;
  status: string;
  client?: { name: string; nif: string };
}

const HISTORY: DocumentVersion<InvoiceDoc>[] = [
  {
    versionId: 'v1',
    createdAt: '2026-05-01T10:00:00Z',
    authorId: 'u1',
    authorName: 'Manuel Laguna',
    snapshot: { number: '2026/001', amount: 1000, status: 'DRAFT' },
    changeNote: 'Creación inicial',
  },
  {
    versionId: 'v2',
    createdAt: '2026-05-02T15:30:00Z',
    authorId: 'u1',
    authorName: 'Manuel Laguna',
    snapshot: { number: '2026/001', amount: 1200, status: 'DRAFT' },
    changeNote: 'Subido importe por línea extra',
  },
  {
    versionId: 'v3',
    createdAt: '2026-05-03T09:15:00Z',
    authorId: 'u1',
    authorName: 'Manuel Laguna',
    snapshot: {
      number: '2026/001',
      amount: 1200,
      status: 'ISSUED',
      client: { name: 'Acme S.L.', nif: 'B12345678' },
    },
    changeNote: 'Emisión y datos cliente',
  },
  {
    versionId: 'v4',
    createdAt: '2026-05-20T18:00:00Z',
    authorId: 'u1',
    authorName: 'Manuel Laguna',
    snapshot: {
      number: '2026/001',
      amount: 1200,
      status: 'PAID',
      client: { name: 'Acme S.L.', nif: 'B12345678' },
    },
    changeNote: 'Cobro confirmado',
  },
];

export default function DocumentVersioningLabPage() {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [_selected, setSelected] = useState<string | null>(null);
  const timeline = useMemo(() => buildTimeline(HISTORY), []);

  return (
    <LabPageShell
      title="Versionado de documentos"
      category="Validación"
      description="Cada cambio en factura/contrato deja snapshot. La timeline muestra qué campos cambiaron entre versiones."
    >
      <p className="text-[13px] text-[var(--color-text-secondary)]">
        Documento de ejemplo: Factura 2026/001 con 4 versiones
      </p>

      <div className="relative pl-8 space-y-4 border-l-2 border-[var(--color-border)] ml-3">
        {timeline.map((entry) => (
          <div key={entry.version.versionId} className="relative">
            <div className="absolute -left-[37px] top-0 w-6 h-6 rounded-full bg-[var(--color-blue,#0A84FF)] text-white flex items-center justify-center text-[11px] font-bold">
              {entry.version.versionId.replace('v', '')}
            </div>
            <button
              onClick={() => setSelected(entry.version.versionId)}
              className="w-full text-left p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] hover:border-[var(--color-blue,#0A84FF)] transition-colors"
            >
              <div className="flex items-center gap-3 mb-2">
                <Avatar name={entry.version.authorName} size={28} />
                <div className="flex-1">
                  <p className="text-[13px] font-semibold">{entry.version.authorName}</p>
                  <p className="text-[11.5px] text-[var(--color-text-tertiary)]">
                    <TimeAgo date={entry.version.createdAt} live={false} />
                  </p>
                </div>
                <Pill tone="gray" size="sm">
                  {entry.diffs.length} cambio{entry.diffs.length !== 1 ? 's' : ''}
                </Pill>
              </div>
              {entry.version.changeNote && (
                <p className="text-[12.5px] italic text-[var(--color-text-secondary)] mb-2">
                  "{entry.version.changeNote}"
                </p>
              )}
              {entry.diffs.length > 0 && (
                <ul className="space-y-1">
                  {entry.diffs.map((d, i) => (
                    <li key={i} className="text-[12px] font-mono flex items-center gap-2">
                      <span className="text-[var(--color-text-tertiary)]">{d.field}:</span>
                      <span className="text-[var(--color-red)]">
                        {JSON.stringify(d.oldValue) ?? '—'}
                      </span>
                      <span>→</span>
                      <span className="text-[var(--color-green)]">
                        {JSON.stringify(d.newValue) ?? '—'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </button>
          </div>
        ))}
      </div>
    </LabPageShell>
  );
}
