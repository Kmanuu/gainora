// ============================================================================
// PricingCard.tsx — Tarjeta individual de plan en el UpgradeModal
// ============================================================================
// Aplica la jugada psicológica del CEO (memoria `project_pricing`):
//   - precio promocional grande
//   - precio tachado anchor a su lado
//   - "MÁS POPULAR" en el plan PRO
//   - "Ahorras X€" en los 3 primeros meses
// ============================================================================

import { type ReactNode } from 'react';
import clsx from 'clsx';
import { Check } from 'lucide-react';
import Button from '../ui/Button';
import Pill from '../ui/Pill';
import type { Plan } from '../../../../shared/features';

export interface PricingCardProps {
  plan: Plan;
  name: string;
  /// Precio operativo en céntimos (mensual o YEARLY/12 si es anual).
  priceCents: number;
  /// Precio tachado anchor en céntimos (mensual). 0 → no se muestra.
  anchorCents: number;
  /// Si la card representa el plan anual, mostramos "/mes" + nota anual.
  interval: 'MONTHLY' | 'YEARLY';
  /// Plan actual del tenant — para marcar "Tu plan" en lugar de "Empezar".
  isCurrent: boolean;
  /// Marca "MÁS POPULAR" + estilo destacado.
  highlight?: boolean;
  /// Features incluidas como bullets.
  features: ReadonlyArray<string>;
  /// CTA: null = botón deshabilitado (e.g. tu plan actual). Función → click.
  onChoose: (() => void) | null;
  ctaLabel?: string;
  loading?: boolean;
}

export function PricingCard({
  plan,
  name,
  priceCents,
  anchorCents,
  interval,
  isCurrent,
  highlight = false,
  features,
  onChoose,
  ctaLabel,
  loading = false,
}: PricingCardProps) {
  const isFree = plan === 'FREE';

  return (
    <div
      className={clsx(
        'relative flex flex-col rounded-2xl border p-5 transition-all',
        highlight
          ? 'border-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/30 bg-[var(--color-surface)]'
          : 'border-[var(--color-border)] bg-[var(--color-surface)]',
        isCurrent && !highlight && 'ring-1 ring-[var(--color-border-medium)]',
      )}
    >
      {highlight && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <Pill tone="blue" size="sm">
            MÁS POPULAR
          </Pill>
        </div>
      )}
      {isCurrent && (
        <div className="absolute -top-3 right-4">
          <Pill tone="green" size="sm">
            Tu plan
          </Pill>
        </div>
      )}

      <h3 className="text-base font-semibold text-[var(--color-text)]">{name}</h3>

      {/* Precio */}
      <div className="mt-3 flex items-baseline gap-2">
        {isFree ? (
          <span className="text-3xl font-bold text-[var(--color-text)]">Gratis</span>
        ) : (
          <>
            <span className="text-3xl font-bold text-[var(--color-text)]">
              {formatEur(priceCents)}
            </span>
            <span className="text-xs text-[var(--color-text-secondary)]">/mes</span>
            {anchorCents > priceCents && (
              <span className="ml-1 text-sm text-[var(--color-text-tertiary)] line-through">
                {formatEur(anchorCents)}
              </span>
            )}
          </>
        )}
      </div>

      {!isFree && interval === 'YEARLY' && (
        <div className="mt-1 text-xs text-[var(--color-green)]">Pago anual — ahorras 20%</div>
      )}
      {!isFree && interval === 'MONTHLY' && anchorCents > priceCents && (
        <div className="mt-1 text-xs text-[var(--color-green)]">
          Ahorras {formatEur((anchorCents - priceCents) * 3)} en los 3 primeros meses
        </div>
      )}

      {/* Features */}
      <ul className="mt-4 space-y-2 text-sm flex-1">
        {features.map((feat) => (
          <FeatureBullet key={feat} text={feat} />
        ))}
      </ul>

      {/* CTA */}
      <div className="mt-5">
        <Button
          variant={highlight ? 'primary' : 'secondary'}
          fullWidth
          onClick={onChoose ?? undefined}
          disabled={!onChoose || loading}
          loading={loading}
        >
          {ctaLabel ??
            (isCurrent ? 'Tu plan actual' : isFree ? 'Empezar gratis' : 'Cambiar a este plan')}
        </Button>
      </div>
    </div>
  );
}

function FeatureBullet({ text }: { text: string }): ReactNode {
  return (
    <li className="flex gap-2">
      <Check className="h-4 w-4 flex-shrink-0 text-[var(--color-green)] mt-0.5" />
      <span className="text-[var(--color-text-secondary)]">{text}</span>
    </li>
  );
}

function formatEur(cents: number): string {
  const euros = cents / 100;
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: euros % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(euros);
}
