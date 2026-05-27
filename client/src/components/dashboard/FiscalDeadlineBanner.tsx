// ============================================================================
// FiscalDeadlineBanner.tsx — Aviso de plazos AEAT inminentes en el dashboard
// ============================================================================
// V1.8 del roadmap maestro. 3 visiones lo respaldan:
//  - Elena: "si no se presenta a plazo, multa AEAT".
//  - Adriana: "sin esto me da ataque de ansiedad".
//  - Diego: "vende demos, los demás competidores no lo tienen así".
//
// El banner se muestra si hay al menos un plazo en los próximos 7 días.
// El usuario puede descartar un aviso (se guarda en localStorage por id).
// ============================================================================

import { useEffect, useState } from 'react';
import { CalendarClock, ChevronRight, X, Sparkles } from 'lucide-react';
import clsx from 'clsx';
import { api } from '@/lib/api';
import { Link, useNavigate } from 'react-router-dom';

interface UpcomingDeadline {
  date: string;
  originalDate: string;
  model: string;
  label: string;
  periodLabel: string;
  fiscalYear: number;
  quarter: 1 | 2 | 3 | 4 | null;
  daysUntil: number;
  adjustedForHoliday: boolean;
}

interface UpcomingResponse {
  today: string;
  withinDays: number;
  applicableModels: string[];
  deadlines: UpcomingDeadline[];
}

const DISMISS_KEY = 'gainora.fiscal-deadline.dismissed';
const URGENT_DAYS = 7;
const NOTICE_DAYS = 30;

function dismissedSet(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(DISMISS_KEY);
    return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
  } catch {
    return new Set();
  }
}

function persistDismissed(set: Set<string>) {
  try {
    window.localStorage.setItem(DISMISS_KEY, JSON.stringify(Array.from(set)));
  } catch {
    /* localStorage no disponible (modo privado) — ignoramos silenciosamente */
  }
}

function deadlineKey(d: UpcomingDeadline): string {
  return `${d.model}-${d.fiscalYear}-${d.quarter ?? 'A'}`;
}

export default function FiscalDeadlineBanner() {
  const navigate = useNavigate();
  const [deadlines, setDeadlines] = useState<UpcomingDeadline[] | null>(null);
  const [dismissed, setDismissed] = useState<Set<string>>(() => dismissedSet());

  useEffect(() => {
    let alive = true;
    api
      .get<{ success: boolean; data: UpcomingResponse }>(
        `/v1/fiscal-calendar/upcoming?withinDays=${NOTICE_DAYS}`,
      )
      .then((r) => {
        if (alive) setDeadlines(r.data.deadlines);
      })
      .catch(() => {
        // Sin ruido: si el endpoint falla, simplemente no mostramos banner.
        if (alive) setDeadlines([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  const visible = (deadlines ?? []).filter((d) => !dismissed.has(deadlineKey(d)));
  if (visible.length === 0) return null;

  // Mostramos el más próximo en banner grande. Si hay más, link a "ver todos".
  const next = visible[0];
  const isUrgent = next.daysUntil <= URGENT_DAYS;
  const isToday = next.daysUntil === 0;

  function dismiss(key: string) {
    const updated = new Set(dismissed);
    updated.add(key);
    setDismissed(updated);
    persistDismissed(updated);
  }

  function relativeText(d: UpcomingDeadline): string {
    if (d.daysUntil === 0) return 'hoy mismo';
    if (d.daysUntil === 1) return 'mañana';
    return `en ${d.daysUntil} días`;
  }

  function formatSpanishDate(iso: string): string {
    const date = new Date(iso);
    return date.toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  return (
    <div
      className={clsx(
        'mb-4 rounded-[14px] border px-4 py-3 flex items-start gap-3',
        isUrgent
          ? 'bg-[var(--color-orange-subtle)] border-[rgba(255,149,0,0.30)]'
          : 'bg-[var(--color-blue-subtle)] border-[rgba(10,132,255,0.25)]',
      )}
      role="status"
    >
      <div
        className={clsx(
          'shrink-0 w-9 h-9 rounded-full flex items-center justify-center',
          isUrgent ? 'bg-[var(--color-orange)]/15' : 'bg-[var(--color-blue)]/15',
        )}
      >
        <CalendarClock
          className={clsx(
            'w-5 h-5',
            isUrgent ? 'text-[var(--color-orange)]' : 'text-[var(--color-blue)]',
          )}
          strokeWidth={2.2}
        />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="text-[13.5px] font-semibold text-[var(--color-text)]">{next.label}</span>
          <span
            className={clsx(
              'text-[12px] font-medium',
              isUrgent ? 'text-[var(--color-orange)]' : 'text-[var(--color-blue)]',
            )}
          >
            {isToday ? 'vence HOY' : `vence ${relativeText(next)}`}
          </span>
        </div>
        <p className="text-[12px] text-[var(--color-text-secondary)] mt-0.5">
          Período {next.periodLabel}. Fecha límite{' '}
          <span className="font-medium tabular-nums text-[var(--color-text)]">
            {formatSpanishDate(next.date)}
          </span>
          {next.adjustedForHoliday && (
            <span className="text-[var(--color-text-tertiary)] italic">
              {' '}
              (trasladado por festivo)
            </span>
          )}
          {visible.length > 1 && (
            <span className="text-[var(--color-text-tertiary)]">
              {' '}
              · y {visible.length - 1} más en los próximos {NOTICE_DAYS} días
            </span>
          )}
        </p>
        <div className="flex items-center gap-3 mt-1.5 flex-wrap">
          <Link
            to="/informes"
            className={clsx(
              'inline-flex items-center gap-0.5 text-[11.5px] font-semibold',
              isUrgent ? 'text-[var(--color-orange)]' : 'text-[var(--color-blue)]',
              'hover:underline',
            )}
          >
            Ver mis números del trimestre
            <ChevronRight className="w-3 h-3" strokeWidth={2.5} />
          </Link>
          <button
            onClick={() =>
              navigate(
                `/asistente?q=${encodeURIComponent(`¿Cuánto tengo que pagar en el ${next.model} y cuándo es el plazo exacto?`)}`,
              )
            }
            className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#BF5AF2] hover:opacity-80 transition-opacity"
          >
            <Sparkles className="w-3 h-3" strokeWidth={2} />
            Preguntar a GainoraAI
          </button>
        </div>
      </div>

      <button
        onClick={() => dismiss(deadlineKey(next))}
        aria-label="Descartar aviso"
        className="shrink-0 w-7 h-7 rounded-full hover:bg-[rgba(0,0,0,0.06)] dark:hover:bg-[rgba(255,255,255,0.08)] flex items-center justify-center text-[var(--color-text-tertiary)]"
      >
        <X className="w-3.5 h-3.5" strokeWidth={2.2} />
      </button>
    </div>
  );
}
