// ============================================================================
// DraftStatusIndicator.tsx — chip "Guardando.../Borrador guardado HH:MM"
// ============================================================================
// Acompaña a useDraftPersistence. Sutil, en el header de los modales.
// Apple Engineer: "feedback de autosave sin gritar, el usuario sabe que está
// cubierto y sigue trabajando".
// ============================================================================

import { Cloud, CloudOff, CheckCircle2 } from 'lucide-react';
import clsx from 'clsx';
import type { DraftStatus } from '@/hooks/useDraftPersistence';

interface Props {
  status: DraftStatus;
  lastSavedAt: Date | null;
  className?: string;
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

export default function DraftStatusIndicator({ status, lastSavedAt, className }: Props) {
  if (status === 'idle' && !lastSavedAt) return null;

  if (status === 'saving') {
    return (
      <span
        className={clsx(
          'inline-flex items-center gap-1 text-[11px] text-[var(--color-text-tertiary)]',
          className,
        )}
        aria-live="polite"
      >
        <Cloud className="w-3 h-3 animate-pulse" strokeWidth={2} />
        Guardando…
      </span>
    );
  }

  if (status === 'saved' && lastSavedAt) {
    return (
      <span
        className={clsx(
          'inline-flex items-center gap-1 text-[11px] text-[var(--color-green)]',
          className,
        )}
        aria-live="polite"
      >
        <CheckCircle2 className="w-3 h-3" strokeWidth={2} />
        Borrador guardado · {formatTime(lastSavedAt)}
      </span>
    );
  }

  // status === 'idle' pero hay lastSavedAt: tras restauración, mostramos "guardado"
  if (lastSavedAt) {
    return (
      <span
        className={clsx(
          'inline-flex items-center gap-1 text-[11px] text-[var(--color-text-tertiary)]',
          className,
        )}
      >
        <CloudOff className="w-3 h-3" strokeWidth={2} />
        Sin cambios sin guardar
      </span>
    );
  }

  return null;
}
