// ============================================================================
// Kbd.tsx — Tecla / atajo de teclado visible
// ============================================================================
// PLAN_DISENO_FRONT D19+D20 — Linear, Raycast, Stripe muestran atajos como
// pequeñas pastillas estilo tecla. Hace los atajos descubribles.
//
// Uso: <Kbd>⌘</Kbd><Kbd>K</Kbd>  o  <Kbd>Esc</Kbd>
// ============================================================================

import { type ReactNode, type CSSProperties } from 'react';

export interface KbdProps {
  children: ReactNode;
  /** Tamaño visual */
  size?: 'sm' | 'md';
  className?: string;
}

const BASE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontFamily: 'ui-monospace, SFMono-Regular, "SF Mono", Consolas, "Liberation Mono", monospace',
  border: '1px solid var(--color-border-medium, rgba(0,0,0,0.10))',
  borderBottomWidth: '2px',
  borderRadius: '4px',
  background: 'var(--color-surface-alt, #FAFAFA)',
  color: 'var(--color-text-secondary, #6E6E73)',
  lineHeight: '1',
  userSelect: 'none',
};

const SIZES: Record<'sm' | 'md', CSSProperties> = {
  sm: { fontSize: '11px', padding: '2px 5px', minWidth: '20px', height: '20px' },
  md: { fontSize: '12px', padding: '3px 7px', minWidth: '24px', height: '24px' },
};

export function Kbd({ children, size = 'md', className = '' }: KbdProps) {
  return (
    <kbd style={{ ...BASE, ...SIZES[size] }} className={className}>
      {children}
    </kbd>
  );
}

/**
 * Combinación de teclas (con separador visual entre ellas).
 */
export function KbdGroup({ keys, size = 'md' }: { keys: string[]; size?: 'sm' | 'md' }) {
  return (
    <span style={{ display: 'inline-flex', gap: '2px', alignItems: 'center' }}>
      {keys.map((k, i) => (
        <Kbd key={i} size={size}>
          {k}
        </Kbd>
      ))}
    </span>
  );
}
