// ============================================================================
// BreadcrumbNav.tsx — Migas de pan estilo Stripe / Linear
// ============================================================================
// Para navegación jerárquica: "Facturas / 2026/001 / Editar".
// Usa react-router-dom Link si recibimos `href`, sino sólo texto.
// ============================================================================

import { type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import clsx from 'clsx';

export interface BreadcrumbItem {
  label: string;
  /** Si no se proporciona, no es clicable (es la pieza actual). */
  href?: string;
  /** Icono a la izquierda. */
  icon?: ReactNode;
}

interface BreadcrumbNavProps {
  items: BreadcrumbItem[];
  /** Función para navegar — la inyectamos en vez de acoplar a router. */
  onNavigate?: (href: string) => void;
  className?: string;
}

export default function BreadcrumbNav({ items, onNavigate, className }: BreadcrumbNavProps) {
  return (
    <nav aria-label="Breadcrumb" className={clsx('flex items-center min-w-0', className)}>
      <ol className="flex items-center gap-1.5 text-[13px] overflow-x-auto">
        {items.map((item, i) => {
          const isLast = i === items.length - 1;
          const clickable = !isLast && item.href;
          return (
            <li key={i} className="flex items-center gap-1.5 shrink-0">
              {clickable ? (
                <button
                  type="button"
                  onClick={() => onNavigate?.(item.href!)}
                  className="inline-flex items-center gap-1 text-[var(--color-text-secondary)] hover:text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[rgba(10,132,255,0.35)] rounded-md px-1 -mx-1 transition-colors"
                >
                  {item.icon && <span className="shrink-0">{item.icon}</span>}
                  <span className="truncate">{item.label}</span>
                </button>
              ) : (
                <span
                  className={clsx(
                    'inline-flex items-center gap-1 px-1',
                    isLast
                      ? 'text-[var(--color-text)] font-medium'
                      : 'text-[var(--color-text-secondary)]',
                  )}
                  aria-current={isLast ? 'page' : undefined}
                >
                  {item.icon && <span className="shrink-0">{item.icon}</span>}
                  <span className="truncate">{item.label}</span>
                </span>
              )}
              {!isLast && (
                <ChevronRight
                  className="w-3.5 h-3.5 text-[var(--color-text-tertiary)] shrink-0"
                  strokeWidth={2}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
