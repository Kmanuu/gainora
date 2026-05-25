// ============================================================================
// Gauge.tsx — Gauge circular para mostrar score 0-100 (AEAT, salud, etc)
// ============================================================================
// PLAN_DISENO_FRONT D22 — visualización del score 0-100 del Audit AEAT.
// SVG puro, sin dependencias. Color semáforo automático.
// ============================================================================

import { type CSSProperties } from 'react';

export interface GaugeProps {
  /** Valor 0-100 */
  value: number;
  /** Tamaño en px (default 120) */
  size?: number;
  /** Grosor del arco (default 10) */
  strokeWidth?: number;
  /** Etiqueta debajo del número */
  label?: string;
  /** Color forzado (override del semáforo automático) */
  forceColor?: string;
  className?: string;
}

function bandColor(value: number): string {
  if (value >= 75) return 'var(--color-green, #30D158)';
  if (value >= 45) return 'var(--color-orange, #FF9F0A)';
  return 'var(--color-red, #FF453A)';
}

const NUM_STYLE: CSSProperties = {
  fontVariantNumeric: 'tabular-nums',
  fontFeatureSettings: '"tnum"',
};

export function Gauge({
  value,
  size = 120,
  strokeWidth = 10,
  label,
  forceColor,
  className = '',
}: GaugeProps) {
  // Clamp
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  // Arco de 270° (3/4 círculo), empezando arriba
  const arcLength = circumference * 0.75;
  const dashOffset = arcLength - (clamped / 100) * arcLength;
  const color = forceColor ?? bandColor(clamped);

  return (
    <div
      className={className}
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '8px',
      }}
    >
      <div style={{ position: 'relative', width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          style={{ transform: 'rotate(135deg)' }}
        >
          {/* Track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--color-border-subtle, rgba(0,0,0,0.06))"
            strokeWidth={strokeWidth}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeLinecap="round"
          />
          {/* Valor */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 600ms ease-out, stroke 300ms' }}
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
          }}
        >
          <span
            style={{
              ...NUM_STYLE,
              fontSize: size / 3,
              fontWeight: 700,
              color: 'var(--color-text, #1D1D1F)',
              lineHeight: '1',
            }}
          >
            {Math.round(clamped)}
          </span>
          {label && (
            <span
              style={{
                fontSize: '11px',
                color: 'var(--color-text-tertiary, #86868B)',
                marginTop: '4px',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              {label}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
