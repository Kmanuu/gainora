// ============================================================================
// Stepper.tsx — Indicador de progreso por pasos (wizard)
// ============================================================================
// Para procesos multi-step: alta autónomo, asistente Verifactu, onboarding.
// Tres estilos visuales del paso: completed (✓ verde), active (azul) y
// pending (gris). Conecta los pasos con una línea continua.
// ============================================================================

import { type ReactNode } from 'react';
import { Check } from 'lucide-react';
import clsx from 'clsx';

export interface StepItem {
  id: string;
  label: string;
  description?: string;
  /** Icono custom (sustituye el número). */
  icon?: ReactNode;
}

interface StepperProps {
  steps: StepItem[];
  /** Índice del paso actual (0-based). Los anteriores se marcan completed. */
  currentStep: number;
  /** Permite clic en pasos completados o el activo. */
  onStepClick?: (idx: number) => void;
  /** Orientación. */
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

export default function Stepper({
  steps,
  currentStep,
  onStepClick,
  orientation = 'horizontal',
  className = '',
}: StepperProps) {
  if (orientation === 'vertical') {
    return (
      <ol className={clsx('flex flex-col gap-1', className)}>
        {steps.map((step, idx) => {
          const status =
            idx < currentStep ? 'completed' : idx === currentStep ? 'active' : 'pending';
          const clickable = onStepClick && idx <= currentStep;
          return (
            <li key={step.id} className="flex items-start gap-3">
              <div className="flex flex-col items-center">
                <StepIcon status={status} idx={idx} icon={step.icon} />
                {idx < steps.length - 1 && (
                  <div
                    className={clsx(
                      'w-0.5 flex-1 min-h-[24px] my-1',
                      idx < currentStep
                        ? 'bg-[var(--color-blue,#0A84FF)]'
                        : 'bg-[var(--color-border-medium,rgba(0,0,0,0.10))]',
                    )}
                  />
                )}
              </div>
              <button
                type="button"
                onClick={() => clickable && onStepClick(idx)}
                disabled={!clickable}
                className={clsx(
                  'flex-1 text-left pb-4 -mt-0.5',
                  clickable ? 'cursor-pointer' : 'cursor-default',
                )}
              >
                <div
                  className={clsx(
                    'text-[13.5px] font-semibold',
                    status === 'pending'
                      ? 'text-[var(--color-text-tertiary)]'
                      : 'text-[var(--color-text)]',
                  )}
                >
                  {step.label}
                </div>
                {step.description && (
                  <div className="text-[12px] text-[var(--color-text-secondary)] mt-0.5">
                    {step.description}
                  </div>
                )}
              </button>
            </li>
          );
        })}
      </ol>
    );
  }

  // Horizontal
  return (
    <ol className={clsx('flex items-start w-full', className)}>
      {steps.map((step, idx) => {
        const status = idx < currentStep ? 'completed' : idx === currentStep ? 'active' : 'pending';
        const clickable = onStepClick && idx <= currentStep;
        const isLast = idx === steps.length - 1;
        return (
          <li key={step.id} className={clsx('flex items-start', !isLast && 'flex-1')}>
            <button
              type="button"
              onClick={() => clickable && onStepClick(idx)}
              disabled={!clickable}
              className={clsx(
                'flex flex-col items-center gap-1 shrink-0',
                clickable && 'cursor-pointer',
              )}
            >
              <StepIcon status={status} idx={idx} icon={step.icon} />
              <span
                className={clsx(
                  'text-[12px] font-medium max-w-[120px] text-center whitespace-nowrap',
                  status === 'pending'
                    ? 'text-[var(--color-text-tertiary)]'
                    : status === 'active'
                      ? 'text-[var(--color-blue,#0A84FF)] font-semibold'
                      : 'text-[var(--color-text)]',
                )}
              >
                {step.label}
              </span>
            </button>
            {!isLast && (
              <div
                className={clsx(
                  'flex-1 h-0.5 mt-3.5 mx-2',
                  idx < currentStep
                    ? 'bg-[var(--color-blue,#0A84FF)]'
                    : 'bg-[var(--color-border-medium,rgba(0,0,0,0.10))]',
                )}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

function StepIcon({
  status,
  idx,
  icon,
}: {
  status: 'completed' | 'active' | 'pending';
  idx: number;
  icon?: ReactNode;
}) {
  const base =
    'w-7 h-7 rounded-full inline-flex items-center justify-center font-semibold text-[12.5px] border-2 transition-colors';
  if (status === 'completed') {
    return (
      <span
        className={clsx(
          base,
          'bg-[var(--color-blue,#0A84FF)] border-[var(--color-blue,#0A84FF)] text-white',
        )}
      >
        <Check className="w-3.5 h-3.5" strokeWidth={3} />
      </span>
    );
  }
  if (status === 'active') {
    return (
      <span
        className={clsx(
          base,
          'bg-white border-[var(--color-blue,#0A84FF)] text-[var(--color-blue,#0A84FF)]',
        )}
        style={{ boxShadow: '0 0 0 4px rgba(10,132,255,0.12)' }}
      >
        {icon ?? idx + 1}
      </span>
    );
  }
  return (
    <span
      className={clsx(
        base,
        'bg-white border-[var(--color-border-medium,rgba(0,0,0,0.15))] text-[var(--color-text-tertiary)]',
      )}
    >
      {icon ?? idx + 1}
    </span>
  );
}
