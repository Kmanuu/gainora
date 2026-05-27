// ============================================================================
// DescriptionList.tsx — Lista clave-valor estilo Apple Wallet / Stripe details
// ============================================================================
// Para mostrar metadatos / atributos de un objeto: NIF, fecha, IBAN, importe…
// Layout en grid responsive: en móvil 1 columna, en desktop 2 columnas.
// ============================================================================

import { type ReactNode } from 'react';
import clsx from 'clsx';

export interface DescriptionItem {
  label: string;
  value: ReactNode;
  /** Si la celda ocupa toda la fila (útil para valores largos). */
  fullWidth?: boolean;
  /** Tooltip auxiliar. */
  hint?: string;
}

interface DescriptionListProps {
  items: DescriptionItem[];
  /** Layout: stacked (label arriba) o inline (label izq, value der). */
  layout?: 'stacked' | 'inline';
  /** Columnas en desktop (1 o 2). Default 2 si stacked, 1 si inline. */
  columns?: 1 | 2;
  className?: string;
}

export default function DescriptionList({
  items,
  layout = 'stacked',
  columns,
  className = '',
}: DescriptionListProps) {
  const cols = columns ?? (layout === 'inline' ? 1 : 2);

  return (
    <dl
      className={clsx(
        'grid gap-x-6 gap-y-3',
        cols === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1',
        className,
      )}
    >
      {items.map((item, i) => (
        <div
          key={i}
          className={clsx(
            item.fullWidth && 'sm:col-span-2',
            layout === 'inline'
              ? 'flex justify-between items-baseline gap-3'
              : 'flex flex-col gap-0.5',
          )}
        >
          <dt
            className={clsx(
              'text-[12px] uppercase tracking-wider text-[var(--color-text-tertiary)]',
              layout === 'inline' && 'shrink-0',
            )}
            title={item.hint}
          >
            {item.label}
          </dt>
          <dd
            className={clsx(
              'text-[14px] text-[var(--color-text)] font-medium leading-snug',
              layout === 'inline' && 'text-right',
            )}
          >
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
