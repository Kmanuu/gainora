// ============================================================================
// Banner.tsx — Aviso destacado in-page (callout)
// ============================================================================
// Para mostrar info contextual: "Hay 3 facturas pendientes de Verifactu",
// "Atención: Q1 vence en 5 días", etc. No interruptivo como Toast.
//
// Variantes: info (azul), success (verde), warning (naranja), danger (rojo).
// ============================================================================

import { type ReactNode } from 'react';
import { Info, CheckCircle2, AlertTriangle, XCircle, X } from 'lucide-react';
import clsx from 'clsx';

export type BannerVariant = 'info' | 'success' | 'warning' | 'danger';

interface BannerProps {
  variant?: BannerVariant;
  title?: string;
  children?: ReactNode;
  /** Acción CTA opcional. */
  action?: { label: string; onClick: () => void };
  /** Permite cerrar manualmente. */
  onDismiss?: () => void;
  className?: string;
}

const STYLES: Record<
  BannerVariant,
  { bg: string; border: string; icon: ReactNode; titleColor: string }
> = {
  info: {
    bg: 'bg-[rgba(10,132,255,0.06)]',
    border: 'border-[rgba(10,132,255,0.20)]',
    icon: <Info className="w-4 h-4" style={{ color: 'var(--color-blue,#0A84FF)' }} />,
    titleColor: 'text-[var(--color-blue,#0A84FF)]',
  },
  success: {
    bg: 'bg-[rgba(48,209,88,0.06)]',
    border: 'border-[rgba(48,209,88,0.22)]',
    icon: <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--color-green,#30D158)' }} />,
    titleColor: 'text-[var(--color-green,#30D158)]',
  },
  warning: {
    bg: 'bg-[rgba(255,159,10,0.07)]',
    border: 'border-[rgba(255,159,10,0.25)]',
    icon: <AlertTriangle className="w-4 h-4" style={{ color: 'var(--color-orange,#FF9F0A)' }} />,
    titleColor: 'text-[var(--color-orange,#FF9F0A)]',
  },
  danger: {
    bg: 'bg-[rgba(255,69,58,0.07)]',
    border: 'border-[rgba(255,69,58,0.25)]',
    icon: <XCircle className="w-4 h-4" style={{ color: 'var(--color-red,#FF453A)' }} />,
    titleColor: 'text-[var(--color-red,#FF453A)]',
  },
};

export default function Banner({
  variant = 'info',
  title,
  children,
  action,
  onDismiss,
  className = '',
}: BannerProps) {
  const s = STYLES[variant];
  return (
    <div
      role={variant === 'danger' || variant === 'warning' ? 'alert' : 'status'}
      className={clsx(
        'flex items-start gap-3 px-4 py-3 rounded-[12px] border',
        s.bg,
        s.border,
        className,
      )}
    >
      <span className="shrink-0 mt-0.5">{s.icon}</span>
      <div className="flex-1 min-w-0">
        {title && (
          <div className={clsx('text-[13.5px] font-semibold leading-snug', s.titleColor)}>
            {title}
          </div>
        )}
        {children && (
          <div className="text-[13px] text-[var(--color-text-secondary)] leading-snug mt-0.5">
            {children}
          </div>
        )}
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className={clsx(
              'mt-2 text-[12.5px] font-semibold underline underline-offset-2 hover:no-underline',
              s.titleColor,
            )}
          >
            {action.label}
          </button>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          aria-label="Cerrar"
          onClick={onDismiss}
          className="shrink-0 -mr-1 text-[var(--color-text-tertiary)] hover:text-[var(--color-text)] p-1 rounded-md hover:bg-[rgba(0,0,0,0.04)]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
