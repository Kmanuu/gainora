// ============================================================================
// exportProgressTracker.ts — Tracker de progreso para exports masivos
// ============================================================================
// Cuando el usuario pide "exportar TODO el 2026", el proceso puede tardar
// minutos. Este servicio modela el estado del export y ofrece estimación
// de tiempo restante basado en velocidad promedio.
// ============================================================================

export type ExportStage =
  | 'PENDING'
  | 'COLLECTING_DATA'
  | 'GENERATING_FILES'
  | 'COMPRESSING'
  | 'UPLOADING'
  | 'DONE'
  | 'FAILED';

export interface ExportProgressInput {
  exportId: string;
  /** Items totales a procesar. */
  totalItems: number;
  /** Items procesados hasta ahora. */
  processedItems: number;
  /** Fase actual. */
  stage: ExportStage;
  /** Fecha de inicio ISO. */
  startedAt: string;
  /** Fecha "ahora" ISO. */
  now: string;
  /** Mensaje de error si stage=FAILED. */
  errorMessage?: string;
}

export interface ExportProgressResult {
  exportId: string;
  percent: number;
  itemsPerSecond: number;
  /** Segundos transcurridos. */
  elapsedSeconds: number;
  /** Segundos restantes estimados, null si no se puede calcular. */
  etaSeconds: number | null;
  /** ETA humanizado. */
  etaHuman: string;
  stage: ExportStage;
  humanMessage: string;
  isComplete: boolean;
  isFailed: boolean;
}

function isoToMs(iso: string): number {
  return new Date(iso).getTime();
}

function humanizeSeconds(s: number | null): string {
  if (s === null || !Number.isFinite(s)) return '—';
  if (s < 60) return `${Math.round(s)} segundos`;
  const min = Math.floor(s / 60);
  const sec = Math.round(s % 60);
  if (min < 60) return sec > 0 ? `${min} min ${sec}s` : `${min} min`;
  const h = Math.floor(min / 60);
  const remMin = min % 60;
  return remMin > 0 ? `${h}h ${remMin}m` : `${h}h`;
}

export function computeExportProgress(input: ExportProgressInput): ExportProgressResult {
  const elapsedMs = Math.max(0, isoToMs(input.now) - isoToMs(input.startedAt));
  const elapsedSeconds = elapsedMs / 1000;
  const percent =
    input.totalItems > 0
      ? Math.min(100, Math.round((input.processedItems / input.totalItems) * 100))
      : 0;

  const itemsPerSecond =
    elapsedSeconds > 0 ? Math.round((input.processedItems / elapsedSeconds) * 100) / 100 : 0;

  let etaSeconds: number | null = null;
  if (itemsPerSecond > 0 && input.processedItems < input.totalItems) {
    etaSeconds = Math.round((input.totalItems - input.processedItems) / itemsPerSecond);
  }

  const isComplete = input.stage === 'DONE';
  const isFailed = input.stage === 'FAILED';

  let humanMessage: string;
  if (isFailed) {
    humanMessage = `Export falló: ${input.errorMessage ?? 'error desconocido'}.`;
  } else if (isComplete) {
    humanMessage = `Export completado en ${humanizeSeconds(elapsedSeconds)}.`;
  } else {
    humanMessage = `${input.processedItems}/${input.totalItems} procesados (${percent}%). ETA: ${humanizeSeconds(etaSeconds)}.`;
  }

  return {
    exportId: input.exportId,
    percent,
    itemsPerSecond,
    elapsedSeconds: Math.round(elapsedSeconds),
    etaSeconds,
    etaHuman: humanizeSeconds(etaSeconds),
    stage: input.stage,
    humanMessage,
    isComplete,
    isFailed,
  };
}
