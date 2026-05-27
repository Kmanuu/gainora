// ============================================================================
// StatusDot.tsx — Punto de estado compacto (Stripe/Linear style)
// ============================================================================
// PLAN_DISENO_FRONT D8 — Stripe usa "status dot 8px + texto al lado" en
// vez de "badge grande" para estados binarios. Más limpio, alinea bien
// en tablas densas.
//
// Uso: <StatusDot status="paid" /> → 🟢 Pagada
//      <StatusDot status="overdue" label="120 días" /> → 🔴 120 días
// ============================================================================

import { type CSSProperties } from 'react';

export type InvoiceStatus = 'draft' | 'issued' | 'paid' | 'voided' | 'overdue' | 'rectified';
export type PaymentStatus = 'pending' | 'partial' | 'paid' | 'failed';
export type GenericStatus =
  | InvoiceStatus
  | PaymentStatus
  | 'operational'
  | 'degraded'
  | 'down'
  | 'unknown';

const COLOR: Record<GenericStatus, string> = {
  draft: 'var(--color-text-tertiary, #86868B)',
  issued: 'var(--color-blue, #0A84FF)',
  paid: 'var(--color-green, #30D158)',
  voided: 'var(--color-text-tertiary, #86868B)',
  overdue: 'var(--color-red, #FF453A)',
  rectified: 'var(--color-orange, #FF9F0A)',
  pending: 'var(--color-orange, #FF9F0A)',
  partial: 'var(--color-blue, #0A84FF)',
  failed: 'var(--color-red, #FF453A)',
  operational: 'var(--color-green, #30D158)',
  degraded: 'var(--color-orange, #FF9F0A)',
  down: 'var(--color-red, #FF453A)',
  unknown: 'var(--color-text-tertiary, #86868B)',
};

const SPANISH: Record<GenericStatus, string> = {
  draft: 'Borrador',
  issued: 'Emitida',
  paid: 'Pagada',
  voided: 'Anulada',
  overdue: 'Vencida',
  rectified: 'Rectificada',
  pending: 'Pendiente',
  partial: 'Parcial',
  failed: 'Fallida',
  operational: 'Operativo',
  degraded: 'Degradado',
  down: 'Caído',
  unknown: 'Desconocido',
};

interface StatusDotProps {
  status: GenericStatus;
  /** Override del label en castellano */
  label?: string;
  /** Tamaño del dot */
  size?: 'sm' | 'md';
  /** Si tiene animación pulse (estados activos) */
  pulse?: boolean;
  className?: string;
}

export default function StatusDot({
  status,
  label,
  size = 'md',
  pulse = false,
  className,
}: StatusDotProps) {
  const color = COLOR[status];
  const text = label ?? SPANISH[status];
  const dotSize = size === 'sm' ? 6 : 8;
  const fontSize = size === 'sm' ? '12px' : '13px';

  const dotStyle: CSSProperties = {
    width: dotSize,
    height: dotSize,
    borderRadius: '50%',
    background: color,
    flexShrink: 0,
    position: 'relative',
  };

  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        fontSize,
        color: 'var(--color-text-secondary, #6E6E73)',
      }}
    >
      <span style={dotStyle}>
        {pulse && (
          <span
            aria-hidden
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              background: color,
              opacity: 0.4,
              animation: 'status-dot-pulse 2s ease-in-out infinite',
            }}
          />
        )}
      </span>
      <span>{text}</span>
      {/* Style block en línea para no tocar index.css */}
      {pulse && (
        <style>{`
          @keyframes status-dot-pulse {
            0%, 100% { transform: scale(1); opacity: 0.4; }
            50% { transform: scale(1.6); opacity: 0; }
          }
        `}</style>
      )}
    </span>
  );
}
