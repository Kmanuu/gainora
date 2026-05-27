import { useState, useMemo, useEffect, useRef } from 'react';
import LabPageShell from './LabPageShell';
import { computeAEATPenalty } from '@/lib/insights/penaltyCalculatorAEAT';
import NumberInput from '@/components/ui/NumberInput';
import Switch from '@/components/ui/Switch';
import { Money } from '@/components/ui/Money';
import Banner from '@/components/ui/Banner';
import KpiTrend from '@/components/ui/KpiTrend';
import { api } from '@/lib/api';
import { Sparkles, RefreshCw } from 'lucide-react';

interface AiCommentary {
  text: string;
  isMock?: boolean;
}

export default function PenaltyLabPage() {
  const [amountDue, setAmountDue] = useState(1500);
  const [daysLate, setDaysLate] = useState(45);
  const [hadRequirement, setHadRequirement] = useState(false);
  const [paidImmediate, setPaidImmediate] = useState(false);
  const [commentary, setCommentary] = useState<AiCommentary | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const today = new Date();
  const filed = today.toISOString().slice(0, 10);
  const deadline = new Date(today.getTime() - daysLate * 86_400_000).toISOString().slice(0, 10);

  const result = useMemo(
    () =>
      computeAEATPenalty({
        amountDue,
        deadlineDate: deadline,
        filedDate: filed,
        hadPreviousRequirement: hadRequirement,
        paidImmediatelyAndCompliant: paidImmediate,
      }),
    [amountDue, daysLate, hadRequirement, paidImmediate, deadline, filed],
  );

  async function fetchCommentary(r: ReturnType<typeof computeAEATPenalty>) {
    setLoadingAi(true);
    try {
      const prompt = `Soy autónomo en España y he calculado una sanción/recargo AEAT.
${r.coerciveFineRange ? `Multa coercitiva entre ${r.coerciveFineRange.min.toFixed(2)}€ y ${r.coerciveFineRange.max.toFixed(2)}€ por requerimiento previo.` : `Recargo ${r.surchargePercent.toFixed(2)}% (${r.surcharge.toFixed(2)}€) + intereses ${r.interest.toFixed(2)}€ = total extra ${r.totalExtra.toFixed(2)}€. Retraso: ${r.daysLate} días.`}
Dame 1-2 consejos muy concretos para evitar esta situación en el futuro o qué hacer ahora para reducir el impacto.`;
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
  }, [result.totalExtra, result.coerciveFineRange]);

  return (
    <LabPageShell
      title="Calculadora sanciones AEAT"
      category="Fiscal"
      description="Recargo art. 27 LGT (1-15%) + intereses de demora 4,0625% según el retraso. Si hubo requerimiento previo, multa 50%-150%."
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] space-y-4">
          <h3 className="text-[14px] font-semibold mb-2">Tu caso</h3>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Importe a ingresar
            </label>
            <NumberInput
              value={amountDue}
              onChange={setAmountDue}
              min={0}
              step={100}
              decimals={2}
              suffix="€"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Días de retraso
            </label>
            <NumberInput
              value={daysLate}
              onChange={setDaysLate}
              min={0}
              step={1}
              decimals={0}
              suffix="días"
            />
          </div>
          <Switch
            checked={hadRequirement}
            onChange={setHadRequirement}
            label="La AEAT me ha requerido antes"
          />
          <Switch
            checked={paidImmediate}
            onChange={setPaidImmediate}
            label="Pago inmediato y al corriente (descuento 25%)"
          />
        </div>

        <div className="space-y-3">
          {result.coerciveFineRange ? (
            <Banner variant="danger" title="Multa coercitiva (art. 191 LGT)">
              Entre <Money value={result.coerciveFineRange.min} /> y{' '}
              <Money value={result.coerciveFineRange.max} />. Consulta gestor.
            </Banner>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <KpiTrend label="Recargo" value={<Money value={result.surcharge} />} />
                <KpiTrend label="Intereses" value={<Money value={result.interest} />} />
              </div>
              <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-red,#FF453A)] rounded-[14px]">
                <p className="text-[12px] text-[var(--color-text-tertiary)] uppercase tracking-wider mb-1">
                  Total extra
                </p>
                <p className="text-[28px] font-bold text-[var(--color-red,#FF453A)]">
                  <Money value={result.totalExtra} />
                </p>
                <p className="text-[12.5px] text-[var(--color-text-secondary)] mt-1">
                  {result.daysLate} días · {result.monthsLate} mes(es) ·{' '}
                  {result.surchargePercent.toFixed(2)}%
                </p>
              </div>
            </>
          )}
          <Banner variant={result.totalExtra > 0 ? 'warning' : 'success'}>
            {result.humanMessage}
          </Banner>
        </div>
      </div>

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
