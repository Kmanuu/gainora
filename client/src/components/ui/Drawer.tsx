// ============================================================================
// Drawer.tsx — Panel deslizante lateral (izquierda o derecha)
// ============================================================================
// Para mostrar detalle/preview/edición sin perder contexto. Diferente a
// Sheet — Drawer ocupa toda la altura y se desliza desde el lado.
//
// Casos uso: vista previa factura, log auditoría, ayuda contextual.
// ============================================================================

import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import clsx from 'clsx';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Lado desde donde aparece. Default 'right'. */
  side?: 'left' | 'right';
  /** Ancho en px. Default 420. */
  width?: number;
  /** Acciones fooler. */
  footer?: ReactNode;
  /** Cerrar al hacer click en backdrop. Default true. */
  closeOnBackdrop?: boolean;
}

export default function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  side = 'right',
  width = 420,
  footer,
  closeOnBackdrop = true,
}: DrawerProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-title"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/25 backdrop-blur-[2px]"
        onClick={() => closeOnBackdrop && onClose()}
        style={{ animation: 'drawer-bd 200ms ease-out forwards' }}
        aria-hidden
      />
      {/* Panel */}
      <div
        ref={ref}
        className={clsx(
          'absolute top-0 bottom-0 bg-[var(--color-surface)] shadow-[0_20px_60px_rgba(0,0,0,0.18)] flex flex-col',
          side === 'right' ? 'right-0' : 'left-0',
        )}
        style={{
          width: `min(${width}px, 100vw)`,
          animation: `drawer-slide-${side} 240ms cubic-bezier(0.25,0.46,0.45,0.94) forwards`,
        }}
      >
        {/* Header */}
        <div className="flex items-start justify-between px-5 py-4 border-b border-[var(--color-border)]">
          <div className="min-w-0">
            <h2
              id="drawer-title"
              className="text-[16px] font-semibold text-[var(--color-text)] tracking-tight"
            >
              {title}
            </h2>
            {description && (
              <p className="text-[12.5px] text-[var(--color-text-secondary)] mt-0.5">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="-mr-2 w-8 h-8 inline-flex items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-alt)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[rgba(10,132,255,0.35)]"
          >
            <X className="w-4 h-4" strokeWidth={2.2} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {/* Footer */}
        {footer && (
          <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-[var(--color-border)] bg-[var(--color-surface-alt)]">
            {footer}
          </div>
        )}
      </div>
      <style>{`
        @keyframes drawer-bd {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes drawer-slide-right {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        @keyframes drawer-slide-left {
          from { transform: translateX(-100%); }
          to { transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}
