import { useState, useMemo, useEffect, useRef } from 'react';
import LabPageShell from './LabPageShell';
import {
  compareSectorBenchmark,
  listSectors,
  type ProfessionalSector,
} from '@/lib/insights/sectorBenchmarkLite';
import NumberInput from '@/components/ui/NumberInput';
import { Money } from '@/components/ui/Money';
import Pill from '@/components/ui/Pill';
import ProgressDonut from '@/components/ui/ProgressDonut';
import Banner from '@/components/ui/Banner';
import DescriptionList from '@/components/ui/DescriptionList';
import { api } from '@/lib/api';
import { Sparkles, RefreshCw } from 'lucide-react';

const SECTOR_LABELS: Record<ProfessionalSector, string> = {
  CONSULTING_IT: 'Consultoría IT',
  DESIGN_CREATIVE: 'Diseño / Creativo',
  COACHING: 'Coaching',
  LAW: 'Abogacía',
  ACCOUNTING: 'Asesoría',
  MARKETING: 'Marketing',
  PHOTOGRAPHY: 'Fotografía',
  WRITING_TRANSLATION: 'Redacción / Traducción',
  PSYCHOLOGY: 'Psicología',
  ARCHITECTURE: 'Arquitectura',
  OTHER: 'Otro',
};

interface AiCommentary {
  text: string;
  isMock?: boolean;
}

export default function SectorBenchmarkLabPage() {
  const [sector, setSector] = useState<ProfessionalSector>('CONSULTING_IT');
  const [revenue, setRevenue] = useState(45000);
  const [expenses, setExpenses] = useState(6000);
  const [dso, setDso] = useState(30);
  const [commentary, setCommentary] = useState<AiCommentary | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const result = useMemo(
    () =>
      compareSectorBenchmark({
        sector,
        myAnnualRevenue: revenue,
        myAnnualExpenses: expenses,
        myDso: dso,
      }),
    [sector, revenue, expenses, dso],
  );

  async function fetchCommentary(
    r: ReturnType<typeof compareSectorBenchmark>,
    sec: ProfessionalSector,
  ) {
    setLoadingAi(true);
    try {
      const sectorLabel = SECTOR_LABELS[sec];
      const prompt = `Soy autónomo en España en el sector de ${sectorLabel}.
Mi facturación está en el percentil ${r.myPercentile} del sector (${r.band === 'TOP_25' ? 'top 25%' : r.band === 'BOTTOM_25' ? 'bottom 25%' : 'banda media'}). Mediana sector: ${r.benchmark.medianAnnualRevenue.toFixed(0)}€.
Mi ratio gastos: ${(r.myExpenseRatio * 100).toFixed(1)}% vs típico ${(r.benchmark.typicalExpenseRatio * 100).toFixed(0)}%.
Dame 1-2 recomendaciones concretas para mejorar mi posición en este sector.`;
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
      fetchCommentary(result, sector);
    }, 800);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [result.myPercentile, sector]);

  return (
    <LabPageShell
      title="Benchmark por sector"
      category="Insights"
      description="Compara tu negocio con el promedio del sector: facturación, ratio gastos, días de cobro. Datos orientativos."
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] space-y-3">
          <h3 className="text-[14px] font-semibold">Tus datos</h3>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Sector
            </label>
            <select
              value={sector}
              onChange={(e) => setSector(e.target.value as ProfessionalSector)}
              className="w-full h-10 px-3 rounded-[8px] border border-[var(--color-border-medium)] bg-[var(--color-surface)] text-[14px]"
            >
              {listSectors().map((s) => (
                <option key={s} value={s}>
                  {SECTOR_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Facturación anual
            </label>
            <NumberInput
              value={revenue}
              onChange={setRevenue}
              min={0}
              step={1000}
              decimals={2}
              suffix="€"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Gastos deducibles anual
            </label>
            <NumberInput
              value={expenses}
              onChange={setExpenses}
              min={0}
              step={500}
              decimals={2}
              suffix="€"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              DSO (días cobro medio)
            </label>
            <NumberInput value={dso} onChange={setDso} min={0} step={5} decimals={0} suffix="d" />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <ProgressDonut
              value={result.myPercentile}
              max={100}
              showPercent
              size={120}
              centerSubLabel="Percentil"
            />
            <div>
              <Pill
                tone={
                  result.band === 'TOP_25' ? 'green' : result.band === 'BOTTOM_25' ? 'red' : 'blue'
                }
                size="md"
              >
                {result.band === 'TOP_25'
                  ? 'Top 25%'
                  : result.band === 'BOTTOM_25'
                    ? 'Bottom 25%'
                    : 'Banda media'}
              </Pill>
              <p className="text-[12px] text-[var(--color-text-tertiary)] mt-1">
                Sector: {SECTOR_LABELS[sector]}
              </p>
            </div>
          </div>
          <DescriptionList
            layout="inline"
            items={[
              {
                label: 'Mediana sector',
                value: <Money value={result.benchmark.medianAnnualRevenue} />,
              },
              { label: 'P25 sector', value: <Money value={result.benchmark.p25Revenue} /> },
              { label: 'P75 sector', value: <Money value={result.benchmark.p75Revenue} /> },
              {
                label: 'Ratio gastos típico',
                value: `${(result.benchmark.typicalExpenseRatio * 100).toFixed(0)}%`,
              },
              { label: 'Tu ratio gastos', value: `${(result.myExpenseRatio * 100).toFixed(1)}%` },
              { label: 'DSO típico', value: `${result.benchmark.typicalDso} días` },
              { label: 'Tu DSO', value: `${dso} días` },
            ]}
          />
          <Banner
            variant={
              result.band === 'TOP_25'
                ? 'success'
                : result.band === 'BOTTOM_25'
                  ? 'warning'
                  : 'info'
            }
          >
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
                onClick={() => fetchCommentary(result, sector)}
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
