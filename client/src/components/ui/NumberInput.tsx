// ============================================================================
// NumberInput.tsx — Input numérico con tabular-nums + step buttons
// ============================================================================
// PLAN_DISENO_FRONT D38 — input numérico que respeta formato es-ES
// (coma como decimal), con step buttons, min/max y opcionalmente sufijo €.
//
// Uso:
//   <NumberInput value={42} onChange={setValue} step={1} min={0} suffix="€" />
// ============================================================================

import { useState, useEffect, type CSSProperties, type ChangeEvent } from 'react';
import { Plus, Minus } from 'lucide-react';

interface NumberInputProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  decimals?: number;
  /** Texto a la derecha (€, %, h, etc) */
  suffix?: string;
  placeholder?: string;
  disabled?: boolean;
  /** Mostrar botones +/- (default true) */
  showSteppers?: boolean;
  /** ID para label */
  id?: string;
  ariaLabel?: string;
  className?: string;
  size?: 'sm' | 'md';
}

const TABULAR: CSSProperties = {
  fontVariantNumeric: 'tabular-nums',
  fontFeatureSettings: '"tnum"',
};

function clamp(v: number, min?: number, max?: number): number {
  if (typeof min === 'number' && v < min) return min;
  if (typeof max === 'number' && v > max) return max;
  return v;
}

function format(v: number, decimals: number): string {
  return v.toLocaleString('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: false, // sin agrupación dentro del input para edición fluida
  });
}

function parse(s: string): number | null {
  // es-ES: coma decimal. Aceptamos también punto.
  const normalized = s.replace(/\./g, '').replace(',', '.');
  if (normalized === '' || normalized === '-') return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

export default function NumberInput({
  value,
  onChange,
  min,
  max,
  step = 1,
  decimals = 2,
  suffix,
  placeholder,
  disabled = false,
  showSteppers = true,
  id,
  ariaLabel,
  className = '',
}: NumberInputProps) {
  const [text, setText] = useState(format(value, decimals));

  // Sincronizar texto cuando cambia value desde fuera
  useEffect(() => {
    const parsed = parse(text);
    if (parsed === null || parsed !== value) {
      setText(format(value, decimals));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, decimals]);

  function commit(next: number) {
    const clamped = clamp(next, min, max);
    onChange(clamped);
  }

  function onTextChange(e: ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    setText(raw);
    const parsed = parse(raw);
    if (parsed !== null) {
      commit(parsed);
    }
  }

  function onBlur() {
    const parsed = parse(text);
    if (parsed === null) {
      setText(format(value, decimals));
    } else {
      const c = clamp(parsed, min, max);
      setText(format(c, decimals));
      if (c !== value) onChange(c);
    }
  }

  const isMin = typeof min === 'number' && value <= min;
  const isMax = typeof max === 'number' && value >= max;

  return (
    <div
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'stretch',
        height: '36px',
        border: '1px solid var(--color-border-medium, rgba(0,0,0,0.10))',
        borderRadius: '8px',
        background: 'var(--color-surface, #fff)',
        opacity: disabled ? 0.5 : 1,
        overflow: 'hidden',
      }}
    >
      {showSteppers && (
        <button
          type="button"
          disabled={disabled || isMin}
          onClick={() => commit(value - step)}
          aria-label="Disminuir"
          style={{
            width: '32px',
            border: 'none',
            background: 'var(--color-surface-alt, #FAFAFA)',
            cursor: disabled || isMin ? 'not-allowed' : 'pointer',
            color: 'var(--color-text-secondary, #6E6E73)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRight: '1px solid var(--color-border-medium, rgba(0,0,0,0.08))',
          }}
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
      )}
      <input
        id={id}
        aria-label={ariaLabel}
        type="text"
        inputMode="decimal"
        value={text}
        onChange={onTextChange}
        onBlur={onBlur}
        placeholder={placeholder}
        disabled={disabled}
        style={{
          ...TABULAR,
          flex: 1,
          border: 'none',
          outline: 'none',
          padding: '0 10px',
          fontSize: '14px',
          background: 'transparent',
          textAlign: 'right',
          color: 'var(--color-text, #1D1D1F)',
          minWidth: '60px',
        }}
      />
      {suffix && (
        <span
          style={{
            padding: '0 10px',
            display: 'inline-flex',
            alignItems: 'center',
            fontSize: '13px',
            color: 'var(--color-text-tertiary, #86868B)',
            borderLeft: '1px solid var(--color-border-subtle, rgba(0,0,0,0.06))',
            background: 'var(--color-surface-alt, #FAFAFA)',
          }}
        >
          {suffix}
        </span>
      )}
      {showSteppers && (
        <button
          type="button"
          disabled={disabled || isMax}
          onClick={() => commit(value + step)}
          aria-label="Aumentar"
          style={{
            width: '32px',
            border: 'none',
            background: 'var(--color-surface-alt, #FAFAFA)',
            cursor: disabled || isMax ? 'not-allowed' : 'pointer',
            color: 'var(--color-text-secondary, #6E6E73)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderLeft: '1px solid var(--color-border-medium, rgba(0,0,0,0.08))',
          }}
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export { format as formatNumberValue, parse as parseNumberValue, clamp as clampNumberValue };
