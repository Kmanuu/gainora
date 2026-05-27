// ============================================================================
// Combobox.tsx — Input con autocompletado y opciones desplegables
// ============================================================================
// Para selección de cliente, categoría, etc. Filtra al escribir.
// ============================================================================

import { useState, useRef, useEffect, type ReactNode, type KeyboardEvent } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import clsx from 'clsx';

export interface ComboOption {
  value: string;
  label: string;
  description?: string;
  /** Icono / avatar a la izquierda. */
  leading?: ReactNode;
  disabled?: boolean;
}

interface ComboboxProps {
  options: ComboOption[];
  value: string | null;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Permite escribir un valor que no esté en options. */
  allowCustom?: boolean;
  fullWidth?: boolean;
  size?: 'sm' | 'md';
  /** Máximo de opciones mostradas. Default 50. */
  maxResults?: number;
  className?: string;
}

export default function Combobox({
  options,
  value,
  onChange,
  placeholder = 'Selecciona…',
  allowCustom = false,
  fullWidth = false,
  size = 'md',
  maxResults = 50,
  className,
}: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const filtered = options
    .filter((o) => {
      if (!query) return true;
      const q = query.toLowerCase();
      return o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q);
    })
    .slice(0, maxResults);

  // Cerrar al click fuera
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  // Sincronizar query con value cuando llega de fuera
  useEffect(() => {
    if (value !== null) {
      const found = options.find((o) => o.value === value);
      setQuery(found?.label ?? value);
    } else {
      setQuery('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  function selectIndex(idx: number) {
    const opt = filtered[idx];
    if (!opt || opt.disabled) return;
    onChange(opt.value);
    setQuery(opt.label);
    setOpen(false);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered.length > 0) {
        selectIndex(highlightIdx);
      } else if (allowCustom && query) {
        onChange(query);
        setOpen(false);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  const inputHeight = size === 'sm' ? 32 : 36;

  return (
    <div
      ref={containerRef}
      className={clsx('relative inline-block', fullWidth && 'w-full', className)}
      style={{ width: fullWidth ? '100%' : '260px' }}
    >
      <div
        className="relative"
        onClick={() => {
          setOpen(true);
          inputRef.current?.focus();
        }}
      >
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setHighlightIdx(0);
          }}
          onKeyDown={onKeyDown}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          className={clsx(
            'w-full pr-9 pl-3 border rounded-[8px] text-[14px] outline-none',
            size === 'sm' && 'text-[13px]',
            'border-[var(--color-border-medium)] bg-[var(--color-surface)]',
            'focus:ring-[3px] focus:ring-[rgba(10,132,255,0.35)]',
          )}
          style={{ height: inputHeight }}
        />
        <ChevronDown
          className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--color-text-tertiary)]"
          style={{
            transform: `translateY(-50%) rotate(${open ? 180 : 0}deg)`,
            transition: 'transform 150ms',
          }}
        />
      </div>

      {open && (
        <div className="absolute left-0 right-0 mt-1 max-h-[280px] overflow-y-auto z-50 bg-[var(--color-surface)] border border-[var(--color-border-medium)] rounded-[10px] shadow-[0_8px_24px_rgba(0,0,0,0.10)]">
          {filtered.length === 0 ? (
            <div className="px-3 py-2 text-[13px] text-[var(--color-text-tertiary)]">
              {allowCustom && query ? `Usar "${query}" como valor` : 'Sin resultados'}
            </div>
          ) : (
            filtered.map((opt, i) => (
              <button
                key={opt.value}
                type="button"
                disabled={opt.disabled}
                onClick={() => selectIndex(i)}
                onMouseEnter={() => setHighlightIdx(i)}
                className={clsx(
                  'w-full text-left px-3 py-2 inline-flex items-center gap-2',
                  i === highlightIdx && !opt.disabled
                    ? 'bg-[var(--color-blue-subtle,rgba(10,132,255,0.08))]'
                    : 'hover:bg-[var(--color-surface-alt)]',
                  opt.disabled && 'opacity-50 cursor-not-allowed',
                )}
              >
                {opt.leading && <span className="shrink-0">{opt.leading}</span>}
                <div className="flex-1 min-w-0">
                  <p className="text-[13.5px] truncate">{opt.label}</p>
                  {opt.description && (
                    <p className="text-[11.5px] text-[var(--color-text-tertiary)] truncate">
                      {opt.description}
                    </p>
                  )}
                </div>
                {value === opt.value && <Check className="w-3.5 h-3.5 text-[var(--color-blue)]" />}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
