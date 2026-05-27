// ============================================================================
// ProgressDonut.tsx — Donut chart de 1 valor (alternativa compacta a Gauge)
// ============================================================================
// Para mostrar progreso/uso/consumo: "32 de 50 facturas usadas".
// SVG puro, sin librerías. Anima al cambiar el valor.
// ============================================================================

import { type CSSProperties } from 'react';

interface ProgressDonutProps {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  /** Texto central. Si no se proporciona, muestra "value / max" o "%". */
  centerLabel?: string;
  centerSubLabel?: string;
  color?: string;
  /** Si mostrar valor como porcentaje. */
  showPercent?: boolean;
  className?: string;
}

const TABULAR: CSSProperties = {
  fontVariantNumeric: 'tabular-nums',
  fontFeatureSettings: '"tnum"',
};

function bandColor(pct: number): string {
  if (pct < 50) return 'var(--color-green, #30D158)';
  if (pct < 80) return 'var(--color-blue, #0A84FF)';
  if (pct < 95) return 'var(--color-orange, #FF9F0A)';
  return 'var(--color-red, #FF453A)';
}

export default function ProgressDonut({
  value,
  max = 100,
  size = 120,
  strokeWidth = 10,
  centerLabel,
  centerSubLabel,
  color,
  showPercent = false,
  className = '',
}: ProgressDonutProps) {
  const clamped = Math.max(0, Math.min(max, value));
  const pct = max > 0 ? (clamped / max) * 100 : 0;
  const radius = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ - (pct / 100) * circ;
  const fillColor = color ?? bandColor(pct);

  return (
    <div
      className={className}
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
      }}
    >
      <div style={{ position: 'relative', width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--color-border-subtle, rgba(0,0,0,0.06))"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={fillColor}
            strokeWidth={strokeWidth}
            strokeDasharray={circ}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            style={{
              transform: 'rotate(-90deg)',
              transformOrigin: 'center',
              transition: 'stroke-dashoffset 600ms cubic-bezier(0.25,0.46,0.45,0.94), stroke 300ms',
            }}
          />
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'column',
            textAlign: 'center',
          }}
        >
          <span
            style={{
              ...TABULAR,
              fontSize: size / 4,
              fontWeight: 700,
              color: 'var(--color-text, #1D1D1F)',
              lineHeight: 1,
            }}
          >
            {centerLabel ?? (showPercent ? `${Math.round(pct)}%` : `${Math.round(clamped)}/${max}`)}
          </span>
          {centerSubLabel && (
            <span
              style={{
                fontSize: '11px',
                color: 'var(--color-text-tertiary, #86868B)',
                marginTop: '3px',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              {centerSubLabel}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
