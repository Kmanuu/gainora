// ============================================================================
// Accordion.tsx — Lista colapsable de secciones
// ============================================================================

import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import clsx from 'clsx';

export interface AccordionItem {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  content: ReactNode;
}

interface AccordionProps {
  items: AccordionItem[];
  /** Permite múltiples paneles abiertos. Default false. */
  multiple?: boolean;
  /** IDs abiertos por defecto. */
  defaultOpen?: string[];
  className?: string;
}

export default function Accordion({
  items,
  multiple = false,
  defaultOpen = [],
  className,
}: AccordionProps) {
  const [open, setOpen] = useState<Set<string>>(new Set(defaultOpen));

  function toggle(id: string) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        if (!multiple) next.clear();
        next.add(id);
      }
      return next;
    });
  }

  return (
    <div
      className={clsx(
        'rounded-[12px] border border-[var(--color-border)] divide-y divide-[var(--color-border)] overflow-hidden bg-[var(--color-surface)]',
        className,
      )}
    >
      {items.map((item) => {
        const isOpen = open.has(item.id);
        return (
          <div key={item.id}>
            <button
              type="button"
              onClick={() => toggle(item.id)}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[var(--color-surface-alt)] transition-colors"
              aria-expanded={isOpen}
            >
              <div className="flex-1 min-w-0">
                <div className="text-[14px] font-semibold text-[var(--color-text)]">
                  {item.title}
                </div>
                {item.description && (
                  <div className="text-[12.5px] text-[var(--color-text-secondary)] mt-0.5">
                    {item.description}
                  </div>
                )}
              </div>
              <ChevronDown
                className="w-4 h-4 text-[var(--color-text-tertiary)] shrink-0"
                style={{
                  transform: `rotate(${isOpen ? 180 : 0}deg)`,
                  transition: 'transform 180ms',
                }}
              />
            </button>
            {isOpen && (
              <div className="px-4 pb-4 pt-1 text-[13.5px] text-[var(--color-text-secondary)]">
                {item.content}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
