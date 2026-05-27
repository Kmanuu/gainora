// ============================================================================
// Switch.tsx — Toggle estilo iOS para ajustes booleanos
// ============================================================================
// PLAN_DISENO_FRONT D24 — Apple iOS toggle: 51×31 con thumb 27×27.
// Animación spring del thumb (300ms). Color verde semáforo iOS.
//
// Uso:
//   <Switch checked={on} onChange={setOn} label="Recibir emails" />
// ============================================================================

import { useId, type ReactNode } from 'react';

interface SwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  /** Label visible junto al switch */
  label?: ReactNode;
  /** Tamaño */
  size?: 'sm' | 'md';
  /** Texto accesible si no hay label visible */
  ariaLabel?: string;
  className?: string;
}

export default function Switch({
  checked,
  onChange,
  disabled = false,
  label,
  size = 'md',
  ariaLabel,
  className = '',
}: SwitchProps) {
  const id = useId();
  const width = size === 'sm' ? 36 : 44;
  const height = size === 'sm' ? 22 : 26;
  const thumbSize = height - 4;
  const thumbX = checked ? width - thumbSize - 2 : 2;

  const inner = (
    <button
      id={id}
      role="switch"
      type="button"
      aria-checked={checked}
      aria-label={!label ? ariaLabel : undefined}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      style={{
        position: 'relative',
        flexShrink: 0,
        width,
        height,
        borderRadius: height / 2,
        background: checked
          ? 'var(--color-green, #30D158)'
          : 'var(--color-border-medium, rgba(120,120,128,0.32))',
        border: 'none',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.4 : 1,
        padding: 0,
        transition: 'background 200ms ease',
        outline: 'none',
      }}
      onFocus={(e) => (e.currentTarget.style.boxShadow = '0 0 0 3px rgba(10,132,255,0.35)')}
      onBlur={(e) => (e.currentTarget.style.boxShadow = 'none')}
    >
      <span
        aria-hidden
        style={{
          position: 'absolute',
          top: 2,
          left: thumbX,
          width: thumbSize,
          height: thumbSize,
          borderRadius: '50%',
          background: '#fff',
          boxShadow: '0 2px 4px rgba(0,0,0,0.18)',
          transition: 'left 220ms cubic-bezier(0.34,1.56,0.64,1)',
        }}
      />
    </button>
  );

  if (!label) return <span className={className}>{inner}</span>;

  return (
    <label
      htmlFor={id}
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '10px',
        cursor: disabled ? 'not-allowed' : 'pointer',
        userSelect: 'none',
        fontSize: '14px',
        color: 'var(--color-text, #1D1D1F)',
      }}
    >
      {inner}
      <span>{label}</span>
    </label>
  );
}
