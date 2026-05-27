// ============================================================================
// Skeleton.tsx — Loader rectangular con shimmer consistente
// ============================================================================
// PLAN_DISENO_FRONT D13 — skeleton loader consistente. Hoy hay `.skeleton`
// repartido en CSS. Este componente lo wrappea con tipos seguros.
//
// Uso:
//   <Skeleton width={120} height={20} />
//   <Skeleton.Text lines={3} />
//   <Skeleton.Avatar size={40} />
//   <Skeleton.Card />
// ============================================================================

import { type CSSProperties } from 'react';
import clsx from 'clsx';

interface SkeletonProps {
  width?: number | string;
  height?: number | string;
  className?: string;
  /** Border-radius en px (default 6) */
  radius?: number;
}

function Skeleton({ width, height = 16, className, radius = 6 }: SkeletonProps) {
  const style: CSSProperties = {
    width: width ?? '100%',
    height,
    borderRadius: `${radius}px`,
  };
  return <span className={clsx('skeleton block', className)} style={style} aria-hidden />;
}

/**
 * Bloque de texto con varias líneas (la última más corta).
 */
function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={clsx('space-y-2', className)} aria-hidden>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} height={14} width={i === lines - 1 ? '75%' : '100%'} radius={4} />
      ))}
    </div>
  );
}

/**
 * Avatar circular skeleton.
 */
function SkeletonAvatar({ size = 40 }: { size?: number }) {
  return <Skeleton width={size} height={size} radius={999} />;
}

/**
 * Card skeleton: padding + 3 líneas.
 */
function SkeletonCard({ className }: { className?: string }) {
  return (
    <div
      className={clsx(
        'p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[12px]',
        className,
      )}
    >
      <Skeleton height={20} width="40%" className="mb-3" />
      <SkeletonText lines={3} />
    </div>
  );
}

/**
 * Fila de tabla skeleton: 4 celdas configurables.
 */
function SkeletonTableRow({ cols = 4 }: { cols?: number }) {
  return (
    <div className="flex items-center gap-3 py-3 border-b border-[var(--color-border)]" aria-hidden>
      {Array.from({ length: cols }).map((_, i) => (
        <Skeleton
          key={i}
          height={14}
          width={i === 0 ? '30%' : i === cols - 1 ? '15%' : '20%'}
          radius={4}
        />
      ))}
    </div>
  );
}

// Compound API: <Skeleton.Text />, <Skeleton.Avatar />, etc.
Skeleton.Text = SkeletonText;
Skeleton.Avatar = SkeletonAvatar;
Skeleton.Card = SkeletonCard;
Skeleton.TableRow = SkeletonTableRow;

export default Skeleton;
