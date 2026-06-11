// ============================================================================
// SearchBox.tsx — Input de búsqueda con icono e indicador de loading
// ============================================================================

import { type CSSProperties, type InputHTMLAttributes } from 'react';
import { Search, X, Loader2 } from 'lucide-react';

interface SearchBoxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'size'> {
  value: string;
  onChange: (val: string) => void;
  onClear?: () => void;
  loading?: boolean;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
}

export default function SearchBox({
  value,
  onChange,
  onClear,
  loading = false,
  size = 'md',
  fullWidth = false,
  placeholder = 'Buscar…',
  ...rest
}: SearchBoxProps) {
  const height = size === 'sm' ? '32px' : '36px';
  const fontSize = size === 'sm' ? '13px' : '14px';

  const containerStyle: CSSProperties = {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    width: fullWidth ? '100%' : '280px',
  };

  return (
    <div style={containerStyle}>
      <Search
        className="w-3.5 h-3.5"
        style={{
          position: 'absolute',
          left: 10,
          color: 'var(--color-text-tertiary, #86868B)',
          pointerEvents: 'none',
        }}
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        {...rest}
        style={{
          width: '100%',
          height,
          padding: '0 32px 0 32px',
          border: '1px solid var(--color-border-medium, rgba(0,0,0,0.10))',
          borderRadius: '8px',
          background: 'var(--color-surface, #fff)',
          fontSize,
          outline: 'none',
        }}
        onFocus={(e) => (e.currentTarget.style.boxShadow = '0 0 0 3px rgba(10,132,255,0.35)')}
        onBlur={(e) => (e.currentTarget.style.boxShadow = 'none')}
      />
      {loading && (
        <Loader2
          className="w-3.5 h-3.5"
          style={{
            position: 'absolute',
            right: 10,
            color: 'var(--color-text-tertiary)',
            animation: 'spin 1s linear infinite',
          }}
        />
      )}
      {!loading && value.length > 0 && onClear && (
        <button
          type="button"
          onClick={() => {
            onChange('');
            onClear();
          }}
          aria-label="Limpiar"
          style={{
            position: 'absolute',
            right: 6,
            width: 22,
            height: 22,
            borderRadius: '50%',
            border: 'none',
            background: 'var(--color-surface-alt, #F0F0F0)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: 'var(--color-text-secondary)',
          }}
        >
          <X className="w-3 h-3" strokeWidth={2.5} />
        </button>
      )}
    </div>
  );
}
