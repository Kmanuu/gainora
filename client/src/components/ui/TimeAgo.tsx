// ============================================================================
// TimeAgo.tsx — "hace 3 días", "ayer", "hace 5 minutos"
// ============================================================================
// Humaniza fechas pasadas (y futuras) en castellano. Auto-actualiza cada
// minuto si está montado. Acepta Date o ISO string.
// ============================================================================

import { useEffect, useState, type CSSProperties } from 'react';

interface TimeAgoProps {
  /** Fecha de referencia. */
  date: Date | string;
  /** Fecha "ahora" inyectable para testing. */
  now?: Date;
  /** Refrescar automáticamente cada minuto. Default true. */
  live?: boolean;
  /** Tooltip mostrando la fecha completa al hacer hover. Default true. */
  showTooltip?: boolean;
  className?: string;
  style?: CSSProperties;
}

// eslint-disable-next-line react-refresh/only-export-components
export function formatRelative(date: Date, now: Date = new Date()): string {
  const diffMs = date.getTime() - now.getTime();
  const isFuture = diffMs > 0;
  const absSec = Math.abs(diffMs) / 1000;

  if (absSec < 30) return 'ahora mismo';

  const absMin = absSec / 60;
  if (absMin < 1) {
    return isFuture ? `en ${Math.round(absSec)} segundos` : `hace ${Math.round(absSec)} segundos`;
  }
  if (absMin < 60) {
    const n = Math.round(absMin);
    const unit = n === 1 ? 'minuto' : 'minutos';
    return isFuture ? `en ${n} ${unit}` : `hace ${n} ${unit}`;
  }
  const absH = absMin / 60;
  if (absH < 24) {
    const n = Math.round(absH);
    const unit = n === 1 ? 'hora' : 'horas';
    return isFuture ? `en ${n} ${unit}` : `hace ${n} ${unit}`;
  }
  const absD = absH / 24;
  if (absD < 2) {
    return isFuture ? 'mañana' : 'ayer';
  }
  if (absD < 30) {
    const n = Math.round(absD);
    return isFuture ? `en ${n} días` : `hace ${n} días`;
  }
  const absMo = absD / 30;
  if (absMo < 12) {
    const n = Math.round(absMo);
    const unit = n === 1 ? 'mes' : 'meses';
    return isFuture ? `en ${n} ${unit}` : `hace ${n} ${unit}`;
  }
  const absY = absMo / 12;
  const n = Math.round(absY);
  const unit = n === 1 ? 'año' : 'años';
  return isFuture ? `en ${n} ${unit}` : `hace ${n} ${unit}`;
}

export default function TimeAgo({
  date,
  now,
  live = true,
  showTooltip = true,
  className,
  style,
}: TimeAgoProps) {
  const target = typeof date === 'string' ? new Date(date) : date;
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 60_000);
    return () => window.clearInterval(id);
  }, [live]);

  const ref = now ?? new Date();
  const text = formatRelative(target, ref);
  const fullDate = target.toLocaleString('es-ES', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  return (
    <time
      dateTime={target.toISOString()}
      title={showTooltip ? fullDate : undefined}
      className={className}
      style={style}
    >
      {text}
    </time>
  );
}
