// ============================================================================
// Progress.tsx — Barra de progreso lineal con label opcional
// ============================================================================
// PLAN_DISENO_FRONT D14 — Stripe / Linear muestran progreso lineal con
// transición suave. Útil para upload de CSV, parsing AEAT, etc.
//
// Uso:
//   <Progress value={62} max={100} label="Procesando 62 de 100" />
// ============================================================================

import { type CSSProperties } from 'react';

interface ProgressProps {
  /** Valor actual (0..max) */
  value: number;
  /** Máximo (default 100) */
  max?: number;
  /** Label opcional sobre la barra */
  label?: string;
  /** Mostrar porcentaje a la derecha */
  showPercent?: boolean;
  /** Color forzado (override semáforo) */
  color?: string;
  /** Tamaño */
  size?: 'sm' | 'md';
  /** Indeterminate (animación shimmer infinita) */
  indeterminate?: boolean;
  className?: string;
}

function bandColor(pct: number): string {
  if (pct >= 75) return 'var(--color-green, #30D158)';
  if (pct >= 30) return 'var(--color-blue, #0A84FF)';
  return 'var(--color-orange, #FF9F0A)';
}

const NUM_STYLE: CSSProperties = {
  fontVariantNumeric: 'tabular-nums',
  fontFeatureSettings: '"tnum"',
};

export default function Progress({
  value,
  max = 100,
  label,
  showPercent = false,
  color,
  size = 'md',
  indeterminate = false,
  className = '',
}: ProgressProps) {
  const clamped = Math.max(0, Math.min(max, value));
  const pct = max > 0 ? (clamped / max) * 100 : 0;
  const fill = color ?? bandColor(pct);
  const trackHeight = size === 'sm' ? 4 : 6;

  return (
    <div className={className} style={{ width: '100%' }}>
      {(label || showPercent) && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '6px',
            fontSize: '12.5px',
            color: 'var(--color-text-secondary, #6E6E73)',
          }}
        >
          {label && <span>{label}</span>}
          {showPercent && <span style={NUM_STYLE}>{Math.round(pct)}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={indeterminate ? undefined : clamped}
        aria-valuemin={0}
        aria-valuemax={max}
        style={{
          width: '100%',
          height: trackHeight,
          background: 'var(--color-surface-alt, rgba(0,0,0,0.06))',
          borderRadius: '999px',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {indeterminate ? (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: `linear-gradient(90deg, transparent, ${fill}, transparent)`,
              backgroundSize: '40% 100%',
              backgroundRepeat: 'no-repeat',
              animation: 'progress-indeterminate 1.4s ease-in-out infinite',
            }}
          />
        ) : (
          <div
            style={{
              width: `${pct}%`,
              height: '100%',
              background: fill,
              borderRadius: '999px',
              transition: 'width 300ms cubic-bezier(0.4,0,0.2,1), background 300ms',
            }}
          />
        )}
        {indeterminate && (
          <style>{`
            @keyframes progress-indeterminate {
              0%   { background-position: -40% 0%; }
              100% { background-position: 140% 0%; }
            }
          `}</style>
        )}
      </div>
    </div>
  );
}
