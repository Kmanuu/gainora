// ============================================================================
// fiscalTimeline.ts — Línea temporal fiscal anual del autónomo
// ============================================================================
// PLAN_UNICIDAD Ola U6.4 — Elena: ver el año fiscal como una línea con
// cada hito (303 Q1, 130 Q1, 390 anual, 347, etc.) en su posición temporal
// con estado: presentado / pendiente / atrasado / cerca.
//
// Función pura. El controller le pasa los modelos ya presentados; ella
// produce la línea temporal completa.
// ============================================================================

export type MilestoneKind =
  | 'modelo-303'
  | 'modelo-130'
  | 'modelo-111'
  | 'modelo-115'
  | 'modelo-349'
  | 'modelo-390'
  | 'modelo-347'
  | 'modelo-100'
  | 'modelo-184'
  | 'modelo-720'
  | 'iae'
  | 'ss-cuota';

export type MilestoneStatus = 'presented' | 'pending' | 'upcoming' | 'overdue' | 'not-applicable';

export interface FiscalMilestone {
  kind: MilestoneKind;
  label: string;
  /** Fecha límite de presentación */
  dueDate: string; // ISO YYYY-MM-DD
  status: MilestoneStatus;
  /** Días restantes (negativo si pasado) */
  daysRemaining: number;
  /** Mensaje humano */
  humanMessage: string;
  /** ¿Aplica al perfil del usuario? */
  applies: boolean;
}

export interface FiscalProfile {
  /** Año fiscal */
  year: number;
  /** Régimen fiscal */
  taxRegime: 'NATIONAL' | 'EU_INTRA' | 'NON_EU' | 'IGIC_CANARIAS' | 'TICKETBAI' | 'CB_SC';
  /** ¿Hace retenciones a profesionales/empleados? */
  hasWithholdings: boolean;
  /** ¿Tiene local alquilado (paga 115)? */
  hasRentalExpenses: boolean;
  /** ¿Opera intracomunitario (349)? */
  hasIntraCommunity: boolean;
  /** ¿Tiene bienes en extranjero >50k? (720) */
  hasForeignAssets: boolean;
  /** ¿Es CB/SC? (184) */
  isCommunityEntity: boolean;
}

export interface FiscalTimelineInput {
  profile: FiscalProfile;
  /** Modelos ya presentados — kind + Q (o null para anuales) */
  presented: Array<{ kind: MilestoneKind; quarter?: number }>;
  /** Fecha de hoy */
  today?: Date;
}

function daysBetween(a: Date, b: Date): number {
  return Math.ceil((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

function buildQuarterDueDate(year: number, quarter: 1 | 2 | 3 | 4): string {
  // 303 y 130 cierran el día 20 del mes siguiente al trimestre
  const monthMap: Record<number, number> = { 1: 3, 2: 6, 3: 9, 4: 0 }; // 0=enero año siguiente
  const month = monthMap[quarter]!;
  const targetYear = quarter === 4 ? year + 1 : year;
  return `${targetYear}-${String(month + 1).padStart(2, '0')}-20`;
}

function statusOf(dueDate: string, presented: boolean, today: Date): MilestoneStatus {
  if (presented) return 'presented';
  const due = new Date(dueDate + 'T00:00:00Z');
  const days = daysBetween(today, due);
  if (days < 0) return 'overdue';
  if (days <= 7) return 'upcoming';
  return 'pending';
}

function pendientesMilestone(
  year: number,
  quarter: 1 | 2 | 3 | 4,
  kind: MilestoneKind,
  label: string,
  presentedSet: Set<string>,
  today: Date,
): FiscalMilestone {
  const dueDate = buildQuarterDueDate(year, quarter);
  const presented = presentedSet.has(`${kind}-${quarter}`);
  const status = statusOf(dueDate, presented, today);
  const days = daysBetween(today, new Date(dueDate + 'T00:00:00Z'));
  return {
    kind,
    label,
    dueDate,
    status,
    daysRemaining: days,
    humanMessage: humanMessageFor(kind, label, quarter, status, days),
    applies: true,
  };
}

function humanMessageFor(
  _kind: MilestoneKind,
  label: string,
  quarter: number | null,
  status: MilestoneStatus,
  days: number,
): string {
  const qSuffix = quarter ? ` del Q${quarter}` : '';
  switch (status) {
    case 'presented':
      return `${label}${qSuffix} ya presentado. Sigue así.`;
    case 'upcoming':
      return `${label}${qSuffix} vence en ${days} días. Empieza a prepararlo.`;
    case 'pending':
      return `${label}${qSuffix} pendiente — ${days} días por delante.`;
    case 'overdue':
      return `${label}${qSuffix} ATRASADO ${Math.abs(days)} días. Presenta cuanto antes — multa AEAT crece cada día.`;
    case 'not-applicable':
      return `${label}${qSuffix} no aplica a tu perfil.`;
  }
}

export interface FiscalTimelineOutput {
  year: number;
  milestones: FiscalMilestone[];
  /** Próximo a vencer */
  nextUpcoming?: FiscalMilestone;
  /** Atrasados */
  overdueCount: number;
}

export function buildFiscalTimeline(input: FiscalTimelineInput): FiscalTimelineOutput {
  const today = input.today ?? new Date();
  const presentedSet = new Set(
    input.presented.map((p) => `${p.kind}${p.quarter ? `-${p.quarter}` : ''}`),
  );

  const milestones: FiscalMilestone[] = [];

  // 303 + 130 — los 4 trimestres
  for (const q of [1, 2, 3, 4] as const) {
    if (input.profile.taxRegime !== 'IGIC_CANARIAS') {
      milestones.push(
        pendientesMilestone(
          input.profile.year,
          q,
          'modelo-303',
          'Modelo 303 IVA',
          presentedSet,
          today,
        ),
      );
    }
    milestones.push(
      pendientesMilestone(
        input.profile.year,
        q,
        'modelo-130',
        'Modelo 130 IRPF',
        presentedSet,
        today,
      ),
    );

    // 111/115 si aplica
    if (input.profile.hasWithholdings) {
      milestones.push(
        pendientesMilestone(
          input.profile.year,
          q,
          'modelo-111',
          'Modelo 111 retenciones',
          presentedSet,
          today,
        ),
      );
    }
    if (input.profile.hasRentalExpenses) {
      milestones.push(
        pendientesMilestone(
          input.profile.year,
          q,
          'modelo-115',
          'Modelo 115 alquileres',
          presentedSet,
          today,
        ),
      );
    }
    // 349 si tiene operaciones intracomunitarias
    if (input.profile.hasIntraCommunity) {
      milestones.push(
        pendientesMilestone(
          input.profile.year,
          q,
          'modelo-349',
          'Modelo 349 intracomunitario',
          presentedSet,
          today,
        ),
      );
    }
  }

  // Modelo 390 anual — 30 enero año siguiente
  const due390 = `${input.profile.year + 1}-01-30`;
  if (input.profile.taxRegime !== 'IGIC_CANARIAS') {
    const presented390 = presentedSet.has('modelo-390');
    const status390 = statusOf(due390, presented390, today);
    milestones.push({
      kind: 'modelo-390',
      label: 'Modelo 390 anual IVA',
      dueDate: due390,
      status: status390,
      daysRemaining: daysBetween(today, new Date(due390 + 'T00:00:00Z')),
      humanMessage: humanMessageFor(
        'modelo-390',
        'Modelo 390 anual IVA',
        null,
        status390,
        daysBetween(today, new Date(due390 + 'T00:00:00Z')),
      ),
      applies: true,
    });
  }

  // Modelo 347 anual — 28 febrero año siguiente
  const due347 = `${input.profile.year + 1}-02-28`;
  const presented347 = presentedSet.has('modelo-347');
  const status347 = statusOf(due347, presented347, today);
  milestones.push({
    kind: 'modelo-347',
    label: 'Modelo 347 operaciones >3.005€',
    dueDate: due347,
    status: status347,
    daysRemaining: daysBetween(today, new Date(due347 + 'T00:00:00Z')),
    humanMessage: humanMessageFor(
      'modelo-347',
      'Modelo 347 operaciones >3.005€',
      null,
      status347,
      daysBetween(today, new Date(due347 + 'T00:00:00Z')),
    ),
    applies: true,
  });

  // 720 si aplica
  if (input.profile.hasForeignAssets) {
    const due720 = `${input.profile.year + 1}-03-31`;
    const presented720 = presentedSet.has('modelo-720');
    const status720 = statusOf(due720, presented720, today);
    milestones.push({
      kind: 'modelo-720',
      label: 'Modelo 720 bienes extranjero',
      dueDate: due720,
      status: status720,
      daysRemaining: daysBetween(today, new Date(due720 + 'T00:00:00Z')),
      humanMessage: humanMessageFor(
        'modelo-720',
        'Modelo 720 bienes extranjero',
        null,
        status720,
        daysBetween(today, new Date(due720 + 'T00:00:00Z')),
      ),
      applies: true,
    });
  }

  // 184 si es CB/SC
  if (input.profile.isCommunityEntity) {
    const due184 = `${input.profile.year + 1}-02-28`;
    const presented184 = presentedSet.has('modelo-184');
    const status184 = statusOf(due184, presented184, today);
    milestones.push({
      kind: 'modelo-184',
      label: 'Modelo 184 atribución rentas',
      dueDate: due184,
      status: status184,
      daysRemaining: daysBetween(today, new Date(due184 + 'T00:00:00Z')),
      humanMessage: humanMessageFor(
        'modelo-184',
        'Modelo 184 atribución rentas',
        null,
        status184,
        daysBetween(today, new Date(due184 + 'T00:00:00Z')),
      ),
      applies: true,
    });
  }

  // Modelo 100 — renta abril-junio
  const due100 = `${input.profile.year + 1}-06-30`;
  const presented100 = presentedSet.has('modelo-100');
  const status100 = statusOf(due100, presented100, today);
  milestones.push({
    kind: 'modelo-100',
    label: 'Modelo 100 renta IRPF',
    dueDate: due100,
    status: status100,
    daysRemaining: daysBetween(today, new Date(due100 + 'T00:00:00Z')),
    humanMessage: humanMessageFor(
      'modelo-100',
      'Modelo 100 renta IRPF',
      null,
      status100,
      daysBetween(today, new Date(due100 + 'T00:00:00Z')),
    ),
    applies: true,
  });

  // Ordenar por dueDate
  milestones.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const nextUpcoming = milestones.find((m) => m.status === 'upcoming' || m.status === 'pending');
  const overdueCount = milestones.filter((m) => m.status === 'overdue').length;

  const out: FiscalTimelineOutput = {
    year: input.profile.year,
    milestones,
    overdueCount,
  };
  if (nextUpcoming) out.nextUpcoming = nextUpcoming;
  return out;
}
