// ============================================================================
// Tabs.tsx — Tabs con underline animado estilo Stripe Dashboard
// ============================================================================
// PLAN_DISENO_FRONT P (componentes faltantes). Tabs con indicador subrayado
// que anima al cambiar de tab (200ms ease-out). Accesible con teclado
// (←/→/Home/End). Sin layout-breaking — usable en cualquier sección.
// ============================================================================

import { useState, useRef, useEffect, useId, type ReactNode, type KeyboardEvent } from 'react';
import clsx from 'clsx';

export interface TabItem {
  id: string;
  label: string;
  /** Opcional: badge a la derecha del label (ej. número 5) */
  badge?: ReactNode;
  /** Opcional: icono a la izquierda */
  icon?: ReactNode;
  /** Opcional: deshabilitada */
  disabled?: boolean;
}

interface TabsProps {
  items: TabItem[];
  /** ID del tab seleccionado (controlado) o defaultId (no controlado) */
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  /** Tamaño del padding interno */
  size?: 'sm' | 'md';
  /** Full width (ocupa todo el ancho disponible) */
  fullWidth?: boolean;
  className?: string;
}

export default function Tabs({
  items,
  value,
  defaultValue,
  onChange,
  size = 'md',
  fullWidth = false,
  className,
}: TabsProps) {
  const groupId = useId();
  const [internal, setInternal] = useState(defaultValue ?? items[0]?.id ?? '');
  const current = value ?? internal;
  const listRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState({ left: 0, width: 0 });

  // Posicionar el indicador subrayado bajo el tab activo
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const activeBtn = list.querySelector<HTMLButtonElement>(
      `[data-tab-id="${CSS.escape(current)}"]`,
    );
    if (!activeBtn) return;
    const rect = activeBtn.getBoundingClientRect();
    const parentRect = list.getBoundingClientRect();
    setIndicator({
      left: rect.left - parentRect.left,
      width: rect.width,
    });
  }, [current, items]);

  function select(id: string) {
    if (value === undefined) setInternal(id);
    onChange?.(id);
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const enabled = items.filter((it) => !it.disabled);
    const idx = enabled.findIndex((it) => it.id === current);
    if (idx === -1) return;
    let next = idx;
    if (e.key === 'ArrowRight') next = (idx + 1) % enabled.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + enabled.length) % enabled.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = enabled.length - 1;
    else return;
    e.preventDefault();
    select(enabled[next]!.id);
  }

  const sizePx = size === 'sm' ? 'px-3 h-9 text-[13px]' : 'px-4 h-10 text-[14px]';

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label="Pestañas"
      className={clsx(
        'relative inline-flex items-center border-b border-[var(--color-border)]',
        fullWidth && 'w-full',
        className,
      )}
    >
      {items.map((it) => {
        const isActive = it.id === current;
        return (
          <button
            key={it.id}
            data-tab-id={it.id}
            id={`${groupId}-${it.id}`}
            role="tab"
            type="button"
            aria-selected={isActive}
            disabled={it.disabled}
            tabIndex={isActive ? 0 : -1}
            onKeyDown={onKeyDown}
            onClick={() => !it.disabled && select(it.id)}
            className={clsx(
              'relative inline-flex items-center justify-center gap-2 font-medium select-none',
              'transition-colors duration-150',
              'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[rgba(10,132,255,0.35)] focus-visible:ring-offset-0 rounded-t-[6px]',
              sizePx,
              fullWidth && 'flex-1',
              it.disabled && 'opacity-40 cursor-not-allowed',
              !it.disabled &&
                !isActive &&
                'text-[var(--color-text-secondary)] hover:text-[var(--color-text)]',
              !it.disabled && isActive && 'text-[var(--color-text)]',
            )}
          >
            {it.icon && <span className="shrink-0">{it.icon}</span>}
            <span>{it.label}</span>
            {it.badge !== undefined && (
              <span className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1.5 rounded-full text-[10.5px] font-semibold bg-[var(--color-surface-alt)] text-[var(--color-text-secondary)]">
                {it.badge}
              </span>
            )}
          </button>
        );
      })}

      {/* Indicador subrayado animado */}
      <span
        aria-hidden
        className="absolute bottom-0 h-[2px] bg-[var(--color-blue)] rounded-t-[2px] pointer-events-none"
        style={{
          left: indicator.left,
          width: indicator.width,
          transition:
            'left 200ms cubic-bezier(0.25,0.46,0.45,0.94), width 200ms cubic-bezier(0.25,0.46,0.45,0.94)',
        }}
      />
    </div>
  );
}

/**
 * Helper componente para mostrar el panel asociado a un tab.
 * Uso:
 *   <Tabs items={[...]} value={current} onChange={setCurrent} />
 *   <TabPanel show={current === 'general'}>...</TabPanel>
 */
export function TabPanel({
  show,
  children,
  className,
}: {
  show: boolean;
  children: ReactNode;
  className?: string;
}) {
  if (!show) return null;
  return (
    <div role="tabpanel" className={clsx('pt-4', className)}>
      {children}
    </div>
  );
}
