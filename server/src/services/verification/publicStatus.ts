// ============================================================================
// publicStatus.ts — Status page público de Gainora (sin auth)
// ============================================================================
// PLAN_UNICIDAD Ola U4.3 — status.gainora.app público mostrando estado
// de los crons y servicios. Diferenciador: la competencia oculta cuando
// algo falla.
//
// Función pura: dado el estado de los servicios, produce respuesta JSON.
// El frontend lo renderiza.
// ============================================================================

export type ComponentStatus = 'operational' | 'degraded' | 'down';

export interface ComponentHealth {
  /** Identificador estable */
  id: string;
  /** Nombre humano */
  name: string;
  status: ComponentStatus;
  /** Última ejecución exitosa (ISO) */
  lastSuccessAt: string | null;
  /** Próxima ejecución programada (ISO) */
  nextRunAt: string | null;
  /** Mensaje humano de contexto */
  humanMessage: string;
}

export interface PublicStatusOutput {
  overallStatus: ComponentStatus;
  components: ComponentHealth[];
  /** Mensaje resumen humano */
  humanSummary: string;
  /** Última actualización del status */
  generatedAt: string;
}

export interface PublicStatusInput {
  rollPaymentsCron: {
    lastSuccessAt: Date | null;
    expectedFrequencyHours: number;
    nextRunAt: Date | null;
  };
  idempotencyCleanupCron: {
    lastSuccessAt: Date | null;
    expectedFrequencyHours: number;
    nextRunAt: Date | null;
  };
  database: {
    lastPingAt: Date | null;
    isReachable: boolean;
  };
  resendApi?: {
    lastSuccessAt: Date | null;
    isReachable: boolean;
  };
  /** Fecha de referencia para el cálculo */
  now?: Date;
}

function computeCronHealth(
  cron: { lastSuccessAt: Date | null; expectedFrequencyHours: number },
  now: Date,
): ComponentStatus {
  if (!cron.lastSuccessAt) return 'down';
  const hoursAgo = (now.getTime() - cron.lastSuccessAt.getTime()) / (1000 * 60 * 60);
  // Tolerancia: 1.5x de la frecuencia esperada
  if (hoursAgo > cron.expectedFrequencyHours * 1.5) return 'down';
  if (hoursAgo > cron.expectedFrequencyHours * 1.2) return 'degraded';
  return 'operational';
}

function statusLabel(s: ComponentStatus): string {
  switch (s) {
    case 'operational':
      return 'operativo';
    case 'degraded':
      return 'degradado';
    case 'down':
      return 'caído';
  }
}

function overallFrom(components: ComponentHealth[]): ComponentStatus {
  if (components.some((c) => c.status === 'down')) return 'down';
  if (components.some((c) => c.status === 'degraded')) return 'degraded';
  return 'operational';
}

function humanSummaryFor(overall: ComponentStatus, components: ComponentHealth[]): string {
  if (overall === 'operational') {
    return 'Todos los sistemas funcionan con normalidad. Las facturas, cobros y avisos van a su hora.';
  }
  if (overall === 'degraded') {
    const slow = components.find((c) => c.status === 'degraded');
    return `Algunos servicios van más lentos de lo habitual (${slow?.name ?? 'sistema'}). Tus datos están seguros, pero algunas tareas automáticas pueden retrasarse unas horas.`;
  }
  const down = components.find((c) => c.status === 'down');
  return `Hay un servicio caído (${down?.name ?? 'sistema'}). Estamos trabajando en restaurarlo. Tus datos están seguros — las operaciones manuales siguen funcionando.`;
}

export function buildPublicStatus(input: PublicStatusInput): PublicStatusOutput {
  const now = input.now ?? new Date();

  const rollHealth = computeCronHealth(input.rollPaymentsCron, now);
  const idempotencyHealth = computeCronHealth(input.idempotencyCleanupCron, now);

  const dbHealth: ComponentStatus = input.database.isReachable ? 'operational' : 'down';
  const resendHealth: ComponentStatus = input.resendApi
    ? input.resendApi.isReachable
      ? 'operational'
      : 'degraded'
    : 'operational';

  const components: ComponentHealth[] = [
    {
      id: 'database',
      name: 'Base de datos',
      status: dbHealth,
      lastSuccessAt: input.database.lastPingAt?.toISOString() ?? null,
      nextRunAt: null,
      humanMessage:
        dbHealth === 'operational'
          ? 'La base de datos responde con normalidad.'
          : 'La base de datos no responde. Tus datos están seguros — sólo se afectan operaciones nuevas.',
    },
    {
      id: 'roll-payments-cron',
      name: 'Generación automática de cobros',
      status: rollHealth,
      lastSuccessAt: input.rollPaymentsCron.lastSuccessAt?.toISOString() ?? null,
      nextRunAt: input.rollPaymentsCron.nextRunAt?.toISOString() ?? null,
      humanMessage: `Cron diario que crea cobros recurrentes. Estado: ${statusLabel(rollHealth)}.`,
    },
    {
      id: 'idempotency-cleanup-cron',
      name: 'Limpieza de claves expiradas',
      status: idempotencyHealth,
      lastSuccessAt: input.idempotencyCleanupCron.lastSuccessAt?.toISOString() ?? null,
      nextRunAt: input.idempotencyCleanupCron.nextRunAt?.toISOString() ?? null,
      humanMessage: `Cron horario de mantenimiento. Estado: ${statusLabel(idempotencyHealth)}.`,
    },
    {
      id: 'resend-email',
      name: 'Envío de emails',
      status: resendHealth,
      lastSuccessAt: input.resendApi?.lastSuccessAt?.toISOString() ?? null,
      nextRunAt: null,
      humanMessage:
        resendHealth === 'operational'
          ? 'Servicio de emails operativo. Los recordatorios y notificaciones llegan a tiempo.'
          : 'Hay retrasos en el envío de emails. Tus operaciones internas no se ven afectadas.',
    },
  ];

  const overall = overallFrom(components);

  return {
    overallStatus: overall,
    components,
    humanSummary: humanSummaryFor(overall, components),
    generatedAt: now.toISOString(),
  };
}
