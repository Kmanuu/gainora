// ============================================================================
// Money.tsx — Renderiza importes monetarios con tabular-nums + formato es-ES
// ============================================================================
// PLAN_DISENO_FRONT D1 — Stripe y Mercury usan font-variant-numeric:
// tabular-nums para que los números alineen perfectamente en columnas.
// Este componente lo aplica automáticamente.
//
// Uso: <Money value={1234.56} /> → "1.234,56€" con dígitos monoespaciados.
// ============================================================================

import { type CSSProperties } from 'react';

export interface MoneyProps {
  /** Importe en euros */
  value: number;
  /** Si mostrar el símbolo de euro al final (default true) */
  showSymbol?: boolean;
  /** Decimales a mostrar (default 2) */
  decimals?: number;
  /** Mostrar signo + para positivos (default false) */
  showPlus?: boolean;
  /** Clase CSS adicional */
  className?: string;
  /** Color según signo: verde positivo, rojo negativo */
  semanticColor?: boolean;
}

const TABULAR_STYLE: CSSProperties = {
  fontVariantNumeric: 'tabular-nums',
  fontFeatureSettings: '"tnum"',
};

export function Money({
  value,
  showSymbol = true,
  decimals = 2,
  showPlus = false,
  className = '',
  semanticColor = false,
}: MoneyProps) {
  const sign = value > 0 && showPlus ? '+' : '';
  const formatted = value.toLocaleString('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: true,
  });
  const text = `${sign}${formatted}${showSymbol ? '€' : ''}`;

  let color = '';
  if (semanticColor) {
    if (value > 0) color = 'text-[var(--color-green-bright,#5CE67D)]';
    else if (value < 0) color = 'text-[var(--color-red-bright,#FF6961)]';
  }

  return (
    <span style={TABULAR_STYLE} className={`${color} ${className}`.trim()}>
      {text}
    </span>
  );
}

/**
 * Helper imperativo para casos donde necesitas el texto sin renderizar.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function formatMoney(
  value: number,
  options: { decimals?: number; showSymbol?: boolean } = {},
): string {
  const decimals = options.decimals ?? 2;
  const showSymbol = options.showSymbol ?? true;
  return `${value.toLocaleString('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: true,
  })}${showSymbol ? '€' : ''}`;
}
