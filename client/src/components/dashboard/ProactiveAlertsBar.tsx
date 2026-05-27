// ============================================================================
// ProactiveAlertsBar.tsx — Alertas proactivas IA en el dashboard
// ============================================================================
// Muestra hasta 3 alertas de negocio generadas por GainoraAI. Cada alerta
// es accionable (navega a la sección relevante) y descartable por sesión.
// Se carga en background — si falla, no rompe el dashboard.
// ============================================================================

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, X, ChevronRight, Info } from 'lucide-react';
import { api } from '@/lib/api';

type AlertSeverity = 'critical' | 'warning' | 'info';

interface ProactiveAlert {
  id: string;
  severity: AlertSeverity;
  module: string;
  title: string;
  body: string;
  actionRoute: string | null;
  actionLabel: string | null;
}

interface AlertsResponse {
  alerts: ProactiveAlert[];
  isMock: boolean;
}

const SEV_STYLE: Record<AlertSeverity, { bg: string; border: string; icon: string; text: string }> =
  {
    critical: {
      bg: 'rgba(255,69,58,0.07)',
      border: 'rgba(255,69,58,0.25)',
      icon: '#FF453A',
      text: '#D93025',
    },
    warning: {
      bg: 'rgba(255,159,10,0.07)',
      border: 'rgba(255,159,10,0.25)',
      icon: '#FF9F0A',
      text: '#875500',
    },
    info: {
      bg: 'rgba(10,132,255,0.05)',
      border: 'rgba(10,132,255,0.18)',
      icon: '#0A84FF',
      text: '#003D80',
    },
  };

// Persistir dismissals en sessionStorage para esta sesión
const DISMISSED_KEY = 'gainora:dismissed-alerts';

function getDismissed(): Set<string> {
  try {
    const raw = sessionStorage.getItem(DISMISSED_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function saveDismissed(ids: Set<string>): void {
  try {
    sessionStorage.setItem(DISMISSED_KEY, JSON.stringify([...ids]));
  } catch {
    // ignore
  }
}

export default function ProactiveAlertsBar() {
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState<ProactiveAlert[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(getDismissed);

  useEffect(() => {
    api
      .get<AlertsResponse>('/v1/assistant/alerts')
      .then((r) => setAlerts(r.alerts ?? []))
      .catch(() => {});
  }, []);

  function dismiss(id: string) {
    const next = new Set(dismissed).add(id);
    setDismissed(next);
    saveDismissed(next);
  }

  const visible = alerts.filter((a) => !dismissed.has(a.id)).slice(0, 3);
  if (visible.length === 0) return null;

  return (
    <div className="space-y-2">
      {visible.map((alert) => {
        const style = SEV_STYLE[alert.severity];
        return (
          <div
            key={alert.id}
            className="rounded-[12px] border px-3 py-2.5 flex items-start gap-2.5 animate-fade-up"
            style={{ background: style.bg, borderColor: style.border }}
          >
            {alert.severity === 'info' ? (
              <Info className="w-4 h-4 shrink-0 mt-0.5" style={{ color: style.icon }} />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: style.icon }} />
            )}

            <div className="flex-1 min-w-0">
              <p
                className="text-[12.5px] font-semibold leading-none mb-0.5"
                style={{ color: style.text }}
              >
                {alert.title}
              </p>
              <p className="text-[11.5px] leading-snug text-[var(--color-text-secondary)] line-clamp-2">
                {alert.body.replace(/\*\*/g, '')}
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {alert.actionRoute && alert.actionLabel && (
                <button
                  onClick={() => navigate(alert.actionRoute!)}
                  className="text-[11.5px] font-semibold flex items-center gap-0.5 hover:opacity-80 transition-opacity"
                  style={{ color: style.text }}
                >
                  {alert.actionLabel}
                  <ChevronRight className="w-3 h-3" />
                </button>
              )}
              <button
                onClick={() => dismiss(alert.id)}
                className="w-6 h-6 rounded-full hover:bg-black/08 inline-flex items-center justify-center text-[var(--color-text-tertiary)] transition-colors ml-1"
                aria-label="Descartar alerta"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
