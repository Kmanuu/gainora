// ============================================================================
// Tooltip.tsx — Tooltip con delay y posicionamiento auto-flip
// ============================================================================
// PLAN_DISENO_FRONT D6 — Linear muestra tooltip 400ms hover, 100ms exit.
// Auto-flip si se sale del viewport. Sin librerías externas.
//
// Uso:
//   <Tooltip content="Atajo ⌘K">
//     <button>...</button>
//   </Tooltip>
// ============================================================================

import {
  useState,
  useRef,
  useEffect,
  useCallback,
  cloneElement,
  isValidElement,
  type ReactNode,
  type ReactElement,
  type CSSProperties,
} from 'react';

interface TooltipProps {
  content: ReactNode;
  /** Posición preferida — flip si no cabe (default 'top') */
  side?: 'top' | 'bottom' | 'left' | 'right';
  /** Delay antes de mostrar en ms (default 400) */
  openDelay?: number;
  /** Delay antes de ocultar en ms (default 100) */
  closeDelay?: number;
  /** Hijo único — debe aceptar onMouseEnter/Leave/onFocus/Blur (un elemento, no fragment) */
  children: ReactElement;
  /** Deshabilita el tooltip */
  disabled?: boolean;
}

export default function Tooltip({
  content,
  side = 'top',
  openDelay = 400,
  closeDelay = 100,
  children,
  disabled = false,
}: TooltipProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; placement: typeof side }>({
    top: 0,
    left: 0,
    placement: side,
  });
  const triggerRef = useRef<HTMLElement | null>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const openTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);

  const computePosition = useCallback(() => {
    const trigger = triggerRef.current;
    const tip = tipRef.current;
    if (!trigger || !tip) return;
    const tRect = trigger.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const gap = 6;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const calc = (pl: typeof side): { top: number; left: number } => {
      switch (pl) {
        case 'top':
          return {
            top: tRect.top - tipRect.height - gap,
            left: tRect.left + tRect.width / 2 - tipRect.width / 2,
          };
        case 'bottom':
          return {
            top: tRect.bottom + gap,
            left: tRect.left + tRect.width / 2 - tipRect.width / 2,
          };
        case 'left':
          return {
            top: tRect.top + tRect.height / 2 - tipRect.height / 2,
            left: tRect.left - tipRect.width - gap,
          };
        case 'right':
          return {
            top: tRect.top + tRect.height / 2 - tipRect.height / 2,
            left: tRect.right + gap,
          };
      }
    };

    let placement = side;
    let pos = calc(placement);
    // Auto-flip si se sale arriba o abajo
    if (placement === 'top' && pos.top < 4) {
      placement = 'bottom';
      pos = calc(placement);
    } else if (placement === 'bottom' && pos.top + tipRect.height > vh - 4) {
      placement = 'top';
      pos = calc(placement);
    } else if (placement === 'left' && pos.left < 4) {
      placement = 'right';
      pos = calc(placement);
    } else if (placement === 'right' && pos.left + tipRect.width > vw - 4) {
      placement = 'left';
      pos = calc(placement);
    }
    // Clamp horizontal para top/bottom
    pos.left = Math.max(4, Math.min(vw - tipRect.width - 4, pos.left));
    pos.top = Math.max(4, Math.min(vh - tipRect.height - 4, pos.top));

    setCoords({ ...pos, placement });
  }, [side]);

  useEffect(() => {
    if (open) {
      requestAnimationFrame(computePosition);
      const handler = () => computePosition();
      window.addEventListener('scroll', handler, true);
      window.addEventListener('resize', handler);
      return () => {
        window.removeEventListener('scroll', handler, true);
        window.removeEventListener('resize', handler);
      };
    }
  }, [open, computePosition]);

  useEffect(
    () => () => {
      if (openTimer.current) window.clearTimeout(openTimer.current);
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    },
    [],
  );

  function handleOpen() {
    if (disabled || !content) return;
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    openTimer.current = window.setTimeout(() => setOpen(true), openDelay);
  }

  function handleClose() {
    if (openTimer.current) window.clearTimeout(openTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), closeDelay);
  }

  if (!isValidElement(children)) return children;

  // Inyectamos handlers + ref al hijo
  type AnyProps = Record<string, unknown>;
  const childProps = (children.props ?? {}) as AnyProps;
  const merged: AnyProps = {
    ...childProps,
    ref: (node: HTMLElement | null) => {
      triggerRef.current = node;
      // Reenviar ref si el hijo tenía uno
      const childRef = (children as unknown as { ref?: unknown }).ref;
      if (typeof childRef === 'function') {
        (childRef as (n: HTMLElement | null) => void)(node);
      } else if (childRef && typeof childRef === 'object') {
        // eslint-disable-next-line react-hooks/immutability
        (childRef as { current: HTMLElement | null }).current = node;
      }
    },
    onMouseEnter: (e: unknown) => {
      const cb = childProps.onMouseEnter as ((e: unknown) => void) | undefined;
      cb?.(e);
      handleOpen();
    },
    onMouseLeave: (e: unknown) => {
      const cb = childProps.onMouseLeave as ((e: unknown) => void) | undefined;
      cb?.(e);
      handleClose();
    },
    onFocus: (e: unknown) => {
      const cb = childProps.onFocus as ((e: unknown) => void) | undefined;
      cb?.(e);
      handleOpen();
    },
    onBlur: (e: unknown) => {
      const cb = childProps.onBlur as ((e: unknown) => void) | undefined;
      cb?.(e);
      handleClose();
    },
  };

  const trigger = cloneElement(children, merged);

  const style: CSSProperties = {
    position: 'fixed',
    top: coords.top,
    left: coords.left,
    zIndex: 9999,
    padding: '5px 9px',
    background: 'rgba(28,28,30,0.96)',
    color: '#fff',
    borderRadius: '6px',
    fontSize: '12px',
    lineHeight: '1.3',
    fontWeight: 500,
    pointerEvents: 'none',
    boxShadow: '0 4px 12px rgba(0,0,0,0.20)',
    backdropFilter: 'blur(8px)',
    maxWidth: '260px',
    whiteSpace: 'normal',
    opacity: open ? 1 : 0,
    transform: open ? 'scale(1)' : 'scale(0.96)',
    transformOrigin:
      coords.placement === 'top'
        ? 'bottom center'
        : coords.placement === 'bottom'
          ? 'top center'
          : 'center',
    transition: 'opacity 120ms ease-out, transform 120ms ease-out',
  };

  return (
    <>
      {trigger}
      {open && (
        <div ref={tipRef} role="tooltip" style={style}>
          {content}
        </div>
      )}
    </>
  );
}
