// ============================================================================
// Pill.tsx — Etiqueta pequeña / chip / tag
// ============================================================================
// Diferente a StatusDot — Pill rellena con color y se usa para categorías,
// tags, etiquetas multivalor. Permite icono y cerrar.
// ============================================================================

import { type ReactNode, type MouseEvent } from 'react';
import { X } from 'lucide-react';
import clsx from 'clsx';

export type PillTone = 'gray' | 'blue' | 'green' | 'orange' | 'red' | 'purple' | 'pink' | 'teal';

interface PillProps {
  children: ReactNode;
  tone?: PillTone;
  size?: 'sm' | 'md';
  /** Icono a la izquierda. */
  icon?: ReactNode;
  /** Si se pasa onRemove, aparece una X. */
  onRemove?: (e: MouseEvent<HTMLButtonElement>) => void;
  /** Wrap como botón. */
  onClick?: () => void;
  className?: string;
}

const TONES: Record<PillTone, string> = {
  gray: 'bg-[var(--color-surface-alt,#FAFAFA)] text-[var(--color-text-secondary,#6E6E73)] border-[var(--color-border-medium,rgba(0,0,0,0.08))]',
  blue: 'bg-[rgba(10,132,255,0.10)] text-[var(--color-blue,#0A84FF)] border-[rgba(10,132,255,0.18)]',
  green: 'bg-[rgba(48,209,88,0.10)] text-[#22A847] border-[rgba(48,209,88,0.20)]',
  orange: 'bg-[rgba(255,159,10,0.10)] text-[#C26B00] border-[rgba(255,159,10,0.22)]',
  red: 'bg-[rgba(255,69,58,0.10)] text-[var(--color-red,#FF453A)] border-[rgba(255,69,58,0.22)]',
  purple: 'bg-[rgba(175,82,222,0.10)] text-[#9333EA] border-[rgba(175,82,222,0.20)]',
  pink: 'bg-[rgba(236,72,153,0.10)] text-[#DB2777] border-[rgba(236,72,153,0.22)]',
  teal: 'bg-[rgba(20,184,166,0.10)] text-[#0F766E] border-[rgba(20,184,166,0.22)]',
};

export default function Pill({
  children,
  tone = 'gray',
  size = 'md',
  icon,
  onRemove,
  onClick,
  className = '',
}: PillProps) {
  const sizeClass = size === 'sm' ? 'h-[20px] px-2 text-[11px]' : 'h-[24px] px-2.5 text-[12px]';
  const interactive = onClick !== undefined;

  const inner = (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full border font-medium select-none whitespace-nowrap',
        sizeClass,
        TONES[tone],
        interactive && 'cursor-pointer hover:opacity-80 transition-opacity',
        className,
      )}
    >
      {icon && <span className="shrink-0 inline-flex">{icon}</span>}
      <span>{children}</span>
      {onRemove && (
        <button
          type="button"
          aria-label="Quitar"
          onClick={(e) => {
            e.stopPropagation();
            onRemove(e);
          }}
          className="shrink-0 -mr-1 inline-flex items-center justify-center w-3.5 h-3.5 rounded-full hover:bg-[rgba(0,0,0,0.10)]"
        >
          <X className="w-2.5 h-2.5" />
        </button>
      )}
    </span>
  );

  if (interactive) {
    return (
      <button type="button" onClick={onClick} className="p-0 border-0 bg-transparent">
        {inner}
      </button>
    );
  }
  return inner;
}
