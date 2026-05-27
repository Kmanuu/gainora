// ============================================================================
// Sheet.tsx — Bottom Sheet móvil + Side Sheet desktop
// ============================================================================
// PLAN_DISENO_FRONT D29 — Apple iOS 18 confirma con bottom sheet en móvil,
// modal centrado en desktop. Este componente se adapta a viewport.
//
// Uso:
//   <Sheet open={open} onClose={() => setOpen(false)} title="Título">
//     contenido...
//   </Sheet>
// ============================================================================

import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import clsx from 'clsx';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Acciones primarias en footer (ej. "Guardar" + "Cancelar") */
  footer?: ReactNode;
  /** Tamaño en desktop */
  size?: 'sm' | 'md' | 'lg';
  /** Permitir cerrar con clic en backdrop (default true) */
  closeOnBackdrop?: boolean;
  /** Permitir cerrar con ESC (default true) */
  closeOnEscape?: boolean;
}

const SIZES = {
  sm: 'sm:max-w-[420px]',
  md: 'sm:max-w-[560px]',
  lg: 'sm:max-w-[720px]',
};

export default function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  closeOnBackdrop = true,
  closeOnEscape = true,
}: SheetProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  // ESC cierra
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && closeOnEscape) {
        e.preventDefault();
        onClose();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, closeOnEscape, onClose]);

  // Bloquea scroll del body cuando abierto
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Focus management — primer focuseable al abrir
  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const focusable = dialog.querySelector<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    focusable?.focus();
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-title"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/30 backdrop-blur-[3px] animate-fade-in"
        onClick={() => closeOnBackdrop && onClose()}
        aria-hidden
      />

      {/* Sheet */}
      <div
        ref={dialogRef}
        className={clsx(
          'relative z-10 w-full bg-[var(--color-surface)]',
          'rounded-t-[20px] sm:rounded-[16px]',
          'shadow-[0_20px_60px_rgba(0,0,0,0.18)]',
          'animate-fade-in',
          'max-h-[90vh] flex flex-col',
          SIZES[size],
        )}
      >
        {/* Drag handle visible solo en móvil */}
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <span className="h-1 w-12 rounded-full bg-[var(--color-border-medium)]" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between px-5 sm:px-6 pt-3 sm:pt-5 pb-3 border-b border-[var(--color-border)]">
          <div className="min-w-0">
            <h2
              id="sheet-title"
              className="text-[17px] sm:text-[18px] font-semibold text-[var(--color-text)] tracking-tight"
            >
              {title}
            </h2>
            {description && (
              <p className="text-[13px] text-[var(--color-text-secondary)] mt-0.5">{description}</p>
            )}
          </div>
          <button
            onClick={onClose}
            type="button"
            aria-label="Cerrar"
            className="shrink-0 -mr-2 w-8 h-8 inline-flex items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-alt)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[rgba(10,132,255,0.35)]"
          >
            <X className="w-4 h-4" strokeWidth={2.2} />
          </button>
        </div>

        {/* Contenido scrolleable */}
        <div className="overflow-y-auto flex-1 px-5 sm:px-6 py-4">{children}</div>

        {/* Footer opcional */}
        {footer && (
          <div className="flex items-center justify-end gap-2 px-5 sm:px-6 py-3 border-t border-[var(--color-border)] bg-[var(--color-surface-alt)]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
