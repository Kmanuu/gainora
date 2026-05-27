import { useState, useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { scoreEmailDeliverability, type AuthChecks } from '@/lib/insights/emailDeliverabilityScore';
import SegmentedControl from '@/components/ui/SegmentedControl';
import ProgressDonut from '@/components/ui/ProgressDonut';
import Pill from '@/components/ui/Pill';
import Banner from '@/components/ui/Banner';

type AuthStatus = 'PASS' | 'FAIL' | 'NOT_CONFIGURED';

export default function EmailScoreLabPage() {
  const [subject, setSubject] = useState('Tu factura del mes de mayo');
  const [body, setBody] = useState(
    'Hola, te adjunto la factura 2026/005 por importe de 1.210€. Saludos cordiales.',
  );
  const [spf, setSpf] = useState<AuthStatus>('PASS');
  const [dkim, setDkim] = useState<AuthStatus>('PASS');
  const [dmarc, setDmarc] = useState<AuthStatus>('PASS');

  const result = useMemo(
    () =>
      scoreEmailDeliverability(
        {
          subject,
          textBody: body,
          htmlBody: `<p>${body.replace(/\n/g, '</p><p>')}</p>`,
          from: 'manuel@gainora.app',
          to: 'cliente@example.com',
          replyTo: 'manuel@gainora.app',
        },
        { spf, dkim, dmarc } as AuthChecks,
      ),
    [subject, body, spf, dkim, dmarc],
  );

  const ratingTone =
    result.rating === 'EXCELLENT'
      ? 'green'
      : result.rating === 'GOOD'
        ? 'blue'
        : result.rating === 'WARNING'
          ? 'orange'
          : 'red';

  return (
    <LabPageShell
      title="Score deliverability email"
      category="Comms"
      description="Predice si tu email caerá en SPAM antes de enviarlo. Heurístico (no llamamos a proveedor externo)."
    >
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-5 items-start">
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] space-y-3">
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full h-10 px-3 rounded-[8px] border border-[var(--color-border-medium)] bg-[var(--color-surface)] text-[14px]"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Cuerpo
            </label>
            <textarea
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full p-3 rounded-[8px] border border-[var(--color-border-medium)] bg-[var(--color-surface)] text-[14px]"
            />
          </div>
          <div className="space-y-2">
            <label className="block text-xs text-[var(--color-text-secondary)]">SPF</label>
            <SegmentedControl
              value={spf}
              onChange={(v) => setSpf(v as AuthStatus)}
              size="sm"
              options={[
                { value: 'PASS', label: 'PASS' },
                { value: 'FAIL', label: 'FAIL' },
                { value: 'NOT_CONFIGURED', label: 'No config' },
              ]}
            />
          </div>
          <div className="space-y-2">
            <label className="block text-xs text-[var(--color-text-secondary)]">DKIM</label>
            <SegmentedControl
              value={dkim}
              onChange={(v) => setDkim(v as AuthStatus)}
              size="sm"
              options={[
                { value: 'PASS', label: 'PASS' },
                { value: 'FAIL', label: 'FAIL' },
                { value: 'NOT_CONFIGURED', label: 'No config' },
              ]}
            />
          </div>
          <div className="space-y-2">
            <label className="block text-xs text-[var(--color-text-secondary)]">DMARC</label>
            <SegmentedControl
              value={dmarc}
              onChange={(v) => setDmarc(v as AuthStatus)}
              size="sm"
              options={[
                { value: 'PASS', label: 'PASS' },
                { value: 'FAIL', label: 'FAIL' },
                { value: 'NOT_CONFIGURED', label: 'No config' },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-col items-center gap-2">
          <ProgressDonut
            value={result.score}
            max={100}
            showPercent
            size={150}
            centerSubLabel="Score"
          />
          <Pill tone={ratingTone}>{result.rating}</Pill>
        </div>
      </div>

      {result.factors.length > 0 && (
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
          <h3 className="text-[14px] font-semibold mb-3">Factores</h3>
          <ul className="space-y-1.5">
            {result.factors.map((f, i) => (
              <li key={i} className="flex items-start gap-2 text-[13px]">
                <span
                  className={`font-mono shrink-0 w-12 text-right ${f.delta >= 0 ? 'text-[var(--color-green)]' : 'text-[var(--color-red)]'}`}
                >
                  {f.delta > 0 ? '+' : ''}
                  {f.delta}
                </span>
                <span>{f.label}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.suggestions.length > 0 && (
        <Banner variant="warning" title={`${result.suggestions.length} sugerencia(s)`}>
          <ul className="list-disc pl-5 space-y-1 mt-1">
            {result.suggestions.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </Banner>
      )}
    </LabPageShell>
  );
}
