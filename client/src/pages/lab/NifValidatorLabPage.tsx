import { useState, useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { validateNif, validateNifBatch } from '@/lib/insights/nifCifValidatorFull';
import Pill from '@/components/ui/Pill';
import DescriptionList from '@/components/ui/DescriptionList';
import KpiTrend from '@/components/ui/KpiTrend';
import { CheckCircle2, XCircle } from 'lucide-react';

const ORG_LABELS: Record<string, string> = {
  SA: 'Sociedad Anónima',
  SL: 'Sociedad Limitada',
  COLECTIVA: 'Sociedad Colectiva',
  COMANDITARIA: 'Sociedad Comanditaria',
  COMUNIDAD_BIENES: 'Comunidad de Bienes',
  COOPERATIVA: 'Cooperativa',
  ASOCIACION: 'Asociación',
  COMUNIDAD_PROPIETARIOS: 'Com. Propietarios',
  EXTRANJERA: 'Soc. Extranjera',
  ESPANOLA_PERMANENTE: 'Est. Permanente',
  CONGREGACION_RELIGIOSA: 'Cong. Religiosa',
  AGRUPACION_INTERES: 'AIE',
  OTRA: 'Otra entidad',
};

export default function NifValidatorLabPage() {
  const [single, setSingle] = useState('B12345674');
  const [batch, setBatch] = useState('00000000T\n12345678Z\n12345678A\nB12345674\nP1234567D\nasdf');

  const singleResult = useMemo(() => validateNif(single), [single]);
  const batchResult = useMemo(
    () =>
      validateNifBatch(
        batch
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
      ),
    [batch],
  );

  return (
    <LabPageShell
      title="Validador NIF/NIE/CIF completo"
      category="Validación"
      description="Valida documentos de identidad y fiscales españoles con checksum AEAT oficial. Identifica tipo y, en CIFs, el tipo de entidad."
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-3">
          <h3 className="text-[14px] font-semibold">Validar uno</h3>
          <input
            value={single}
            onChange={(e) => setSingle(e.target.value)}
            className="w-full h-11 px-4 rounded-[10px] border border-[var(--color-border-medium)] bg-[var(--color-surface)] font-mono text-[14px] uppercase"
            placeholder="00000000T"
          />
          <div
            className={`p-4 border rounded-[12px] ${singleResult.isValid ? 'bg-[rgba(48,209,88,0.06)] border-[rgba(48,209,88,0.25)]' : 'bg-[rgba(255,69,58,0.06)] border-[rgba(255,69,58,0.25)]'}`}
          >
            <div className="flex items-center gap-2 mb-3">
              {singleResult.isValid ? (
                <CheckCircle2 className="w-5 h-5 text-[var(--color-green)]" />
              ) : (
                <XCircle className="w-5 h-5 text-[var(--color-red)]" />
              )}
              <h4 className="text-[15px] font-semibold">
                {singleResult.isValid ? 'Válido' : 'Inválido'}
              </h4>
              <Pill
                tone={
                  singleResult.type === 'INVALID'
                    ? 'red'
                    : singleResult.type === 'CIF'
                      ? 'purple'
                      : 'blue'
                }
              >
                {singleResult.type}
              </Pill>
            </div>
            <DescriptionList
              layout="inline"
              items={[
                {
                  label: 'Limpio',
                  value: <span className="font-mono">{singleResult.cleaned || '—'}</span>,
                },
                { label: 'Tipo', value: singleResult.type },
                ...(singleResult.organizationType
                  ? [
                      {
                        label: 'Entidad',
                        value:
                          ORG_LABELS[singleResult.organizationType] ??
                          singleResult.organizationType,
                      },
                    ]
                  : []),
                ...(singleResult.expectedLetter
                  ? [{ label: 'Letra esperada', value: singleResult.expectedLetter }]
                  : []),
                ...(singleResult.providedLetter
                  ? [{ label: 'Letra proporcionada', value: singleResult.providedLetter }]
                  : []),
              ]}
            />
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-[14px] font-semibold">Validación batch</h3>
          <textarea
            value={batch}
            onChange={(e) => setBatch(e.target.value)}
            rows={8}
            className="w-full p-3 rounded-[10px] border border-[var(--color-border-medium)] bg-[var(--color-surface)] font-mono text-[13px]"
          />
          <div className="grid grid-cols-3 gap-2">
            <KpiTrend label="Total" value={batchResult.total.toString()} />
            <KpiTrend label="Válidos" value={batchResult.valid.toString()} trendMeaning="good" />
            <KpiTrend label="Inválidos" value={batchResult.invalid.toString()} trendMeaning="bad" />
          </div>
          <div className="max-h-[200px] overflow-y-auto p-3 bg-[var(--color-surface-alt)] rounded-[10px] text-[12px] font-mono space-y-1">
            {batchResult.results.map((r, i) => (
              <div key={i} className="flex items-center justify-between">
                <span>{r.cleaned || r.raw}</span>
                <span
                  className={r.isValid ? 'text-[var(--color-green)]' : 'text-[var(--color-red)]'}
                >
                  {r.isValid ? `✓ ${r.type}` : `✗ ${r.type}`}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </LabPageShell>
  );
}
