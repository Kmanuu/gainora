// ============================================================================
// Avatar.tsx — Avatar circular con iniciales o foto
// ============================================================================
// PLAN_DISENO_FRONT D36 — cliente con avatar+nombre estilo Mercury.
// Genera color determinista basado en el nombre.
// ============================================================================

import { type CSSProperties } from 'react';

export interface AvatarProps {
  /** Nombre completo — se extraen iniciales */
  name: string;
  /** URL imagen opcional */
  src?: string;
  /** Tamaño en px (default 32) */
  size?: number;
  className?: string;
}

// 10 colores agradables (paleta Tailwind) — selección determinista
const COLORS = [
  '#EF4444', // red
  '#F97316', // orange
  '#F59E0B', // amber
  '#10B981', // emerald
  '#06B6D4', // cyan
  '#3B82F6', // blue
  '#8B5CF6', // violet
  '#EC4899', // pink
  '#84CC16', // lime
  '#14B8A6', // teal
];

// eslint-disable-next-line react-refresh/only-export-components
export function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

// eslint-disable-next-line react-refresh/only-export-components
export function colorFor(name: string): string {
  return COLORS[hashString(name) % COLORS.length]!;
}

// eslint-disable-next-line react-refresh/only-export-components
export function initialsOf(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) return '?';
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

export function Avatar({ name, src, size = 32, className = '' }: AvatarProps) {
  const initials = initialsOf(name);
  const bg = colorFor(name);
  const fontSize = Math.max(10, Math.floor(size * 0.4));

  const style: CSSProperties = {
    width: size,
    height: size,
    borderRadius: '50%',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: bg,
    color: 'white',
    fontWeight: 600,
    fontSize: `${fontSize}px`,
    flexShrink: 0,
    userSelect: 'none',
    overflow: 'hidden',
  };

  if (src) {
    return (
      <span style={style} className={className} aria-label={name}>
        <img src={src} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </span>
    );
  }

  return (
    <span style={style} className={className} aria-label={name} title={name}>
      {initials}
    </span>
  );
}
