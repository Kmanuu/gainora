import { useState, useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { classifyExpense } from '@/lib/insights/expenseClassifier';
import Pill from '@/components/ui/Pill';
import ProgressDonut from '@/components/ui/ProgressDonut';
import NumberInput from '@/components/ui/NumberInput';

const EXAMPLES = [
  'Iberdrola factura abril',
  'Repsol gasolinera M-30',
  'Renfe AVE Madrid-Barcelona',
  'Mercadona Carrer Major',
  'Google Ads campaña mayo',
  'Notion subscription anual',
  'Udemy curso react avanzado',
  'Mapfre seguro RC profesional',
  'Cabify trayecto barajas',
  'Booking.com Hotel NH',
  'Notaría Pérez García escritura',
  'Colegio Oficial de Ingenieros',
];

export default function ExpenseClassifierLabPage() {
  const [description, setDescription] = useState('Mercadona Carrer Major');
  const [amount, setAmount] = useState(45);

  const result = useMemo(() => classifyExpense(description, amount), [description, amount]);

  return (
    <LabPageShell
      title="Clasificador de gastos"
      category="Insights"
      description="Asigna automáticamente cada gasto a una de las 13 categorías AEAT con score de confianza. 90+ patrones merchants ES + reglas semánticas."
    >
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-5 items-start">
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] space-y-3">
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Descripción del gasto
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full h-10 px-3 rounded-[8px] border border-[var(--color-border-medium)] bg-[var(--color-surface)] text-[14px] focus:outline-none focus:ring-[3px] focus:ring-[rgba(10,132,255,0.35)]"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Importe (€)
            </label>
            <NumberInput
              value={amount}
              onChange={setAmount}
              min={0}
              step={5}
              decimals={2}
              suffix="€"
            />
          </div>
          <div>
            <p className="text-xs text-[var(--color-text-tertiary)] mb-1.5 uppercase tracking-wider">
              Ejemplos rápidos
            </p>
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  onClick={() => setDescription(ex)}
                  className="text-[11.5px] px-2 py-1 rounded-full bg-[var(--color-surface-alt)] hover:bg-[var(--color-border)]"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2 min-w-[180px]">
          <ProgressDonut
            value={result.confidence * 100}
            max={100}
            size={120}
            showPercent
            centerSubLabel="Confianza"
          />
          <Pill tone={result.highConfidence ? 'green' : 'orange'} size="md">
            {result.category}
          </Pill>
        </div>
      </div>

      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
        <h3 className="text-[14px] font-semibold mb-3">Reglas que dispararon</h3>
        <ul className="space-y-1">
          {result.matchedRules.length === 0 ? (
            <li className="text-[12.5px] text-[var(--color-text-tertiary)]">
              Sin reglas que matcheen — devuelvo OTROS.
            </li>
          ) : (
            result.matchedRules.map((rule, i) => (
              <li key={i} className="font-mono text-[12px] text-[var(--color-text-secondary)]">
                • {rule}
              </li>
            ))
          )}
        </ul>

        {result.alternatives.length > 0 && (
          <>
            <h3 className="text-[14px] font-semibold mt-4 mb-2">Alternativas</h3>
            <div className="flex flex-wrap gap-2">
              {result.alternatives.map((alt) => (
                <Pill key={alt.category} tone="gray" size="sm">
                  {alt.category} ({(alt.confidence * 100).toFixed(0)}%)
                </Pill>
              ))}
            </div>
          </>
        )}
      </div>
    </LabPageShell>
  );
}
