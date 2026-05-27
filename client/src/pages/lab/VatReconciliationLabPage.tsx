import { useState, useMemo, useEffect, useRef } from 'react';
import LabPageShell from './LabPageShell';
import { reconcileVat, type ReconciliationLibroEntry } from '@/lib/insights/vatReconciliation';
import { Money } from '@/components/ui/Money';
import NumberInput from '@/components/ui/NumberInput';
import Banner from '@/components/ui/Banner';
import Pill from '@/components/ui/Pill';
import DescriptionList from '@/components/ui/DescriptionList';
import { api } from '@/lib/api';
import { Sparkles, RefreshCw } from 'lucide-react';

const LIBRO: ReconciliationLibroEntry[] = [
  { date: '2026-01-15', kind: 'REPERCUTIDO', vatRate: 21, base: 1000, vatAmount: 210 },
  { date: '2026-02-15', kind: 'REPERCUTIDO', vatRate: 21, base: 2000, vatAmount: 420 },
  { date: '2026-02-20', kind: 'REPERCUTIDO', vatRate: 10, base: 500, vatAmount: 50 },
  { date: '2026-03-10', kind: 'SOPORTADO', vatRate: 21, base: 500, vatAmount: 105 },
];

interface AiCommentary {
  text: string;
  isMock?: boolean;
}

export default function VatReconciliationLabPage() {
  const [base21, setBase21] = useState(3000);
  const [base10, setBase10] = useState(500);
  const [basePaid, setBasePaid] = useState(500);
  const [commentary, setCommentary] = useState<AiCommentary | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const result = useMemo(
    () =>
      reconcileVat(LIBRO, {
        quarter: 1,
        year: 2026,
        vatCharged: {
          rate21: { base: base21, quota: Math.round(base21 * 0.21 * 100) / 100 },
          rate10: { base: base10, quota: Math.round(base10 * 0.1 * 100) / 100 },
          rate4: { base: 0, quota: 0 },
        },
        vatPaid: { base: basePaid, quota: Math.round(basePaid * 0.21 * 100) / 100 },
      }),
    [base21, base10, basePaid],
  );

  async function fetchCommentary(r: ReturnType<typeof reconcileVat>) {
    setLoadingAi(true);
    try {
      const issuesSummary =
        r.issues.length === 0
          ? 'sin discrepancias detectadas'
          : r.issues
              .map(
                (i) =>
                  `${i.reference}: declarado ${i.reported.toFixed(2)}€ vs libro ${i.fromBook.toFixed(2)}€ (delta ${i.delta.toFixed(2)}€)`,
              )
              .join('; ');
      const prompt = `Soy autónomo en España y estoy conciliando mi libro de IVA con el Modelo 303 del Q1 2026.
Estado: ${r.ok ? 'conciliación correcta' : 'hay discrepancias'}. ${issuesSummary}.
Dame 1-2 frases concretas sobre qué revisar o cómo evitar estas diferencias antes de presentar el modelo.`;
      const res = await api.post<{ text: string; isMock?: boolean }>('/v1/assistant/chat', {
        messages: [{ role: 'user', content: prompt }],
        stream: false,
      });
      setCommentary({ text: res.text, isMock: res.isMock });
    } catch {
      // silent failure
    } finally {
      setLoadingAi(false);
    }
  }

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      fetchCommentary(result);
    }, 800);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [result.ok, result.issues.length]);

  return (
    <LabPageShell
      title="Conciliación libro IVA ↔ 303"
      category="Validación"
      description="Verifica que lo declarado en el Modelo 303 coincide con el libro de IVA antes de presentar (o detecta errores en uno ya presentado)."
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] space-y-3">
          <h3 className="text-[14px] font-semibold">Tu Modelo 303 Q1 2026 declarado</h3>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Base 21% repercutida
            </label>
            <NumberInput
              value={base21}
              onChange={setBase21}
              min={0}
              step={100}
              decimals={2}
              suffix="€"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Base 10% repercutida
            </label>
            <NumberInput
              value={base10}
              onChange={setBase10}
              min={0}
              step={100}
              decimals={2}
              suffix="€"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Base IVA soportado
            </label>
            <NumberInput
              value={basePaid}
              onChange={setBasePaid}
              min={0}
              step={50}
              decimals={2}
              suffix="€"
            />
          </div>
        </div>

        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
          <h3 className="text-[14px] font-semibold mb-2">Según tu libro</h3>
          <DescriptionList
            layout="inline"
            items={[
              { label: 'Base 21%', value: <Money value={result.summary.bookCharged21.base} /> },
              { label: 'Cuota 21%', value: <Money value={result.summary.bookCharged21.quota} /> },
              { label: 'Base 10%', value: <Money value={result.summary.bookCharged10.base} /> },
              { label: 'Cuota 10%', value: <Money value={result.summary.bookCharged10.quota} /> },
              { label: 'Base soportada', value: <Money value={result.summary.bookPaid.base} /> },
              { label: 'Cuota soportada', value: <Money value={result.summary.bookPaid.quota} /> },
            ]}
          />
        </div>
      </div>

      <Banner variant={result.ok ? 'success' : 'warning'}>{result.humanMessage}</Banner>

      {result.issues.length > 0 && (
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
          <h3 className="text-[14px] font-semibold mb-3">Discrepancias</h3>
          <table className="w-full text-[13px]">
            <thead>
              <tr className="text-left text-[var(--color-text-tertiary)] border-b border-[var(--color-border)]">
                <th className="py-2 pr-3">Casilla</th>
                <th className="py-2 pr-3">Concepto</th>
                <th className="py-2 pr-3 text-right">Declarado</th>
                <th className="py-2 pr-3 text-right">Libro</th>
                <th className="py-2 text-right">Delta</th>
              </tr>
            </thead>
            <tbody>
              {result.issues.map((iss, i) => (
                <tr key={i} className="border-b border-[var(--color-border)]">
                  <td className="py-2 pr-3 font-mono">
                    <Pill tone="red" size="sm">
                      {iss.reference}
                    </Pill>
                  </td>
                  <td className="py-2 pr-3 text-[12.5px]">{iss.message.split(':')[0]}</td>
                  <td className="py-2 pr-3 text-right">
                    <Money value={iss.reported} />
                  </td>
                  <td className="py-2 pr-3 text-right">
                    <Money value={iss.fromBook} />
                  </td>
                  <td className="py-2 text-right font-semibold text-[var(--color-red)]">
                    <Money value={iss.delta} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(loadingAi || commentary) && (
        <div className="rounded-[14px] p-4 bg-gradient-to-r from-purple-500/10 to-violet-500/5 border border-purple-500/20">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-purple-500/15">
              <Sparkles className="h-3.5 w-3.5 text-purple-400" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-400">
                  GainoraAI
                </span>
                {commentary?.isMock && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300">
                    demo
                  </span>
                )}
              </div>
              {loadingAi && !commentary ? (
                <div className="space-y-1.5">
                  <div className="h-3 w-3/4 rounded bg-purple-500/15 animate-pulse" />
                  <div className="h-3 w-1/2 rounded bg-purple-500/10 animate-pulse" />
                </div>
              ) : (
                <p className="text-[13px] text-[var(--color-text-secondary)] leading-relaxed">
                  {commentary?.text}
                </p>
              )}
            </div>
            {!loadingAi && (
              <button
                onClick={() => fetchCommentary(result)}
                className="shrink-0 text-purple-400/60 hover:text-purple-400 transition-colors"
                title="Regenerar"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </LabPageShell>
  );
}
