// ============================================================================
// Heading.tsx — Tipografía jerárquica consistente (h1, h2, h3, h4)
// ============================================================================
// Centraliza tamaños/tracking/weights para que la jerarquía de páginas sea
// 100% consistente. No reemplaza nada existente — uso opt-in en páginas nuevas.
// ============================================================================

import { type ReactNode } from 'react';
import clsx from 'clsx';

interface HeadingProps {
  level: 1 | 2 | 3 | 4;
  children: ReactNode;
  /** Color: 'primary' (texto fuerte) | 'secondary' (suave) | 'accent'. */
  tone?: 'primary' | 'secondary' | 'accent';
  className?: string;
}

const LEVEL_CLASSES: Record<number, string> = {
  1: 'text-[26px] sm:text-[30px] font-bold tracking-tight leading-[1.1]',
  2: 'text-[20px] sm:text-[22px] font-semibold tracking-tight leading-[1.2]',
  3: 'text-[16px] font-semibold tracking-tight leading-[1.3]',
  4: 'text-[13px] font-semibold uppercase tracking-wider leading-[1.4]',
};

const TONE_CLASSES: Record<string, string> = {
  primary: 'text-[var(--color-text)]',
  secondary: 'text-[var(--color-text-secondary)]',
  accent: 'text-[var(--color-blue,#0A84FF)]',
};

export default function Heading({
  level,
  children,
  tone = 'primary',
  className = '',
}: HeadingProps) {
  const Tag = `h${level}` as 'h1' | 'h2' | 'h3' | 'h4';
  return (
    <Tag className={clsx(LEVEL_CLASSES[level], TONE_CLASSES[tone], className)}>{children}</Tag>
  );
}
