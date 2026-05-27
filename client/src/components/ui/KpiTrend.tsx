// ============================================================================
// KpiTrend.tsx — KPI con flecha de tendencia (+/-X% vs periodo anterior)
// ============================================================================
// Variante compacta de KpiCard cuando sólo importa el dato y la tendencia.
// Útil para barras laterales o resúmenes top.
// ============================================================================

import { type ReactNode, type CSSProperties } from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface KpiTrendProps {
  label: string;
  value: ReactNode;
  /** Cambio porcentual vs periodo anterior. Positivo = arriba. null = sin dato. */
  changePct?: number | null;
  /** "good": subir es positivo (verde). "bad": subir es malo (rojo). "neutral": azul. */
  trendMeaning?: 'good' | 'bad' | 'neutral';
  /** Texto descriptivo del periodo de comparación. */
  comparePeriod?: string;
  icon?: ReactNode;
  className?: string;
}

const TABULAR: CSSProperties = {
  fontVariantNumeric: 'tabular-nums',
  fontFeatureSettings: '"tnum"',
};

function pickColor(changePct: number, meaning: 'good' | 'bad' | 'neutral'): string {
  if (meaning === 'neutral') return 'var(--color-blue, #0A84FF)';
  const isPositive = changePct > 0;
  const goodDirection = meaning === 'good' ? isPositive : !isPositive;
  if (changePct === 0) return 'var(--color-text-tertiary, #86868B)';
  return goodDirection ? 'var(--color-green, #30D158)' : 'var(--color-red, #FF453A)';
}

export default function KpiTrend({
  label,
  value,
  changePct,
  trendMeaning = 'good',
  comparePeriod,
  icon,
  className = '',
}: KpiTrendProps) {
  const hasChange = changePct !== null && changePct !== undefined;
  const color = hasChange ? pickColor(changePct, trendMeaning) : undefined;
  const Icon =
    hasChange && changePct > 0 ? TrendingUp : hasChange && changePct < 0 ? TrendingDown : Minus;

  return (
    <div
      className={className}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '12px 14px',
        background: 'var(--color-surface, #fff)',
        border: '1px solid var(--color-border, rgba(0,0,0,0.08))',
        borderRadius: '12px',
        minWidth: '160px',
      }}
    >
      {icon && (
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: '9px',
            background: 'var(--color-surface-alt, #FAFAFA)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-text-secondary, #6E6E73)',
            flexShrink: 0,
          }}
        >
          {icon}
        </div>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: '11.5px',
            color: 'var(--color-text-tertiary, #86868B)',
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            fontWeight: 600,
            marginBottom: 1,
          }}
        >
          {label}
        </div>
        <div
          style={{
            ...TABULAR,
            fontSize: '20px',
            fontWeight: 600,
            color: 'var(--color-text, #1D1D1F)',
            lineHeight: 1.1,
          }}
        >
          {value}
        </div>
        {hasChange && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
              marginTop: '4px',
              fontSize: '12px',
              fontWeight: 600,
              color,
            }}
          >
            <Icon className="w-3 h-3" strokeWidth={2.5} />
            <span style={TABULAR}>
              {changePct > 0 ? '+' : ''}
              {changePct.toFixed(1)}%
            </span>
            {comparePeriod && (
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 500,
                  color: 'var(--color-text-tertiary, #86868B)',
                  marginLeft: '4px',
                }}
              >
                {comparePeriod}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
