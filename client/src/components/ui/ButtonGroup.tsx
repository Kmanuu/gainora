// ============================================================================
// ButtonGroup.tsx — Grupo de botones segmentado (acciones conectadas)
// ============================================================================
// Para acciones agrupadas: "Exportar | CSV | PDF | Excel". Estética unificada,
// bordes compartidos.
// ============================================================================

import { type ReactNode } from 'react';
import clsx from 'clsx';

export interface GroupButton {
  id: string;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
}

interface ButtonGroupProps {
  buttons: GroupButton[];
  onClick: (id: string) => void;
  /** Botón activo (resaltado). Opcional — sino sólo se usa para callback. */
  active?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export default function ButtonGroup({
  buttons,
  onClick,
  active,
  size = 'md',
  className = '',
}: ButtonGroupProps) {
  const sizeClass = size === 'sm' ? 'h-8 px-3 text-[12.5px]' : 'h-9 px-3.5 text-[13.5px]';

  return (
    <div
      role="group"
      className={clsx(
        'inline-flex items-stretch border border-[var(--color-border-medium,rgba(0,0,0,0.12))] rounded-[8px] overflow-hidden bg-[var(--color-surface,#fff)]',
        className,
      )}
    >
      {buttons.map((btn, i) => {
        const isFirst = i === 0;
        const isLast = i === buttons.length - 1;
        const isActive = btn.id === active;
        return (
          <button
            key={btn.id}
            type="button"
            disabled={btn.disabled}
            onClick={() => !btn.disabled && onClick(btn.id)}
            className={clsx(
              'inline-flex items-center justify-center gap-1.5 font-medium transition-colors',
              sizeClass,
              !isFirst && 'border-l border-[var(--color-border-medium,rgba(0,0,0,0.10))]',
              isActive
                ? 'bg-[var(--color-blue,#0A84FF)] text-white'
                : btn.disabled
                  ? 'text-[var(--color-text-tertiary)] cursor-not-allowed'
                  : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-alt,#FAFAFA)] hover:text-[var(--color-text)]',
              isFirst && 'rounded-l-[7px]',
              isLast && 'rounded-r-[7px]',
            )}
          >
            {btn.icon && <span className="shrink-0">{btn.icon}</span>}
            <span className="whitespace-nowrap">{btn.label}</span>
          </button>
        );
      })}
    </div>
  );
}
