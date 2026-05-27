// ============================================================================
// LabPageShell — Layout común para todas las páginas /lab/<feature>
// ============================================================================

import { type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Heading from '@/components/ui/Heading';
import BreadcrumbNav from '@/components/ui/BreadcrumbNav';

interface LabPageShellProps {
  title: string;
  description: string;
  /** Etiqueta superior (categoría). */
  category?: string;
  children: ReactNode;
}

export default function LabPageShell({
  title,
  description,
  category,
  children,
}: LabPageShellProps) {
  const navigate = useNavigate();
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1100px] mx-auto space-y-5">
      <BreadcrumbNav
        items={[{ label: 'Lab', href: '/lab' }, { label: title }]}
        onNavigate={(href) => navigate(href)}
      />
      <header className="space-y-1.5">
        {category && (
          <div className="inline-block px-2 py-0.5 rounded-full bg-[var(--color-surface-alt)] text-[10.5px] font-bold text-[var(--color-text-tertiary)] uppercase tracking-wider">
            {category}
          </div>
        )}
        <Heading level={1}>{title}</Heading>
        <p className="text-sm text-[var(--color-text-secondary)] max-w-[720px]">{description}</p>
      </header>
      <div className="space-y-6">{children}</div>
      <div className="pt-2">
        <button
          onClick={() => navigate('/lab')}
          className="inline-flex items-center gap-1.5 text-[13px] text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Volver al Lab
        </button>
      </div>
    </div>
  );
}
