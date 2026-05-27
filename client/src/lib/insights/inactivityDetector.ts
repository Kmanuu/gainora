// ============================================================================
// inactivityDetector.ts — Detecta proyectos / clientes inactivos
// ============================================================================
// Mira las últimas actividades (facturas, horas trackeadas, gastos) y alerta
// sobre items que llevan tiempo sin movimiento. Útil para limpiar la lista
// activa o reactivar antes de que se enfríen del todo.
// ============================================================================

export interface ActivitySource {
  /** ID del proyecto/cliente. */
  id: string;
  name: string;
  /** Fecha de la última actividad detectada (YYYY-MM-DD). */
  lastActivityDate: string | null;
  /** Tipo (cliente o proyecto). */
  kind: 'CLIENT' | 'PROJECT';
}

export interface InactivityAlert {
  id: string;
  name: string;
  kind: 'CLIENT' | 'PROJECT';
  daysInactive: number;
  severity: 'INFO' | 'WARNING' | 'DANGER';
  suggestion: string;
}

export interface InactivityInput {
  sources: ActivitySource[];
  today: string;
  /** Umbral en días para WARNING. Default 30. */
  warningDays?: number;
  /** Umbral en días para DANGER. Default 90. */
  dangerDays?: number;
}

function daysBetween(from: string, to: string): number {
  return Math.round(
    (new Date(to + 'T00:00:00Z').getTime() - new Date(from + 'T00:00:00Z').getTime()) / 86_400_000,
  );
}

export function detectInactivity(input: InactivityInput): InactivityAlert[] {
  const warn = input.warningDays ?? 30;
  const danger = input.dangerDays ?? 90;
  const alerts: InactivityAlert[] = [];

  for (const src of input.sources) {
    if (src.lastActivityDate === null) {
      alerts.push({
        id: src.id,
        name: src.name,
        kind: src.kind,
        daysInactive: Infinity,
        severity: 'DANGER',
        suggestion: `${src.kind === 'CLIENT' ? 'Cliente' : 'Proyecto'} sin actividad nunca registrada. Considera archivarlo.`,
      });
      continue;
    }
    const days = daysBetween(src.lastActivityDate, input.today);
    if (days < warn) continue;

    let severity: InactivityAlert['severity'];
    if (days >= danger) severity = 'DANGER';
    else severity = 'WARNING';

    const suggestion =
      severity === 'DANGER'
        ? `${days} días sin movimiento. ¿Sigue activo? Cierra o archiva.`
        : `${days} días sin movimiento. Contacta para reactivar.`;

    alerts.push({
      id: src.id,
      name: src.name,
      kind: src.kind,
      daysInactive: days,
      severity,
      suggestion,
    });
  }

  return alerts.sort((a, b) => b.daysInactive - a.daysInactive);
}
