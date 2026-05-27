import { useState, useEffect } from 'react';
import LabPageShell from './LabPageShell';
import { computeExportProgress, type ExportStage } from '@/lib/insights/exportProgressTracker';
import Progress from '@/components/ui/Progress';
import DescriptionList from '@/components/ui/DescriptionList';
import Pill from '@/components/ui/Pill';
import Button from '@/components/ui/Button';

export default function ExportProgressLabPage() {
  const [running, setRunning] = useState(false);
  const [processed, setProcessed] = useState(0);
  const [stage, setStage] = useState<ExportStage>('PENDING');
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const total = 250;

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      setProcessed((p) => {
        if (p < 30) {
          setStage('COLLECTING_DATA');
          return p + 5;
        }
        if (p < 200) {
          setStage('GENERATING_FILES');
          return p + 8;
        }
        if (p < 240) {
          setStage('COMPRESSING');
          return p + 4;
        }
        setStage('DONE');
        setRunning(false);
        return total;
      });
    }, 300);
    return () => window.clearInterval(interval);
  }, [running]);

  const now = new Date().toISOString();
  const r = computeExportProgress({
    exportId: 'demo',
    totalItems: total,
    processedItems: processed,
    stage,
    startedAt: startedAt ?? now,
    now,
  });

  function start() {
    setProcessed(0);
    setStage('COLLECTING_DATA');
    setStartedAt(new Date().toISOString());
    setRunning(true);
  }

  function reset() {
    setRunning(false);
    setProcessed(0);
    setStage('PENDING');
    setStartedAt(null);
  }

  return (
    <LabPageShell
      title="Tracker de progreso export"
      category="Insights"
      description="Estima ETA en exports masivos. Pulsa Start para simular una exportación de 250 items con velocidad variable."
    >
      <div className="flex gap-2">
        <Button onClick={start} disabled={running}>
          Iniciar export
        </Button>
        <Button variant="ghost" onClick={reset}>
          Reset
        </Button>
      </div>

      <Progress
        value={r.percent}
        showPercent
        label={`Etapa: ${r.stage}`}
        indeterminate={r.stage === 'COLLECTING_DATA' && r.percent === 0}
      />

      <DescriptionList
        layout="inline"
        items={[
          { label: 'Items', value: `${processed} / ${total}` },
          { label: 'Velocidad', value: `${r.itemsPerSecond} items/s` },
          { label: 'Transcurrido', value: `${r.elapsedSeconds}s` },
          { label: 'ETA', value: r.etaHuman },
          {
            label: 'Estado',
            value: (
              <Pill tone={r.isComplete ? 'green' : r.isFailed ? 'red' : 'blue'} size="sm">
                {r.stage}
              </Pill>
            ),
          },
        ]}
      />

      <div className="p-4 bg-[var(--color-surface-alt)] rounded-[12px] text-[13.5px]">
        {r.humanMessage}
      </div>
    </LabPageShell>
  );
}
