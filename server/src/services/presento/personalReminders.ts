// ============================================================================
// personalReminders.ts — Recordatorios fiscales personalizados por régimen
// ============================================================================
// PLAN_UNICIDAD Ola U2.2 — los competidores envían los MISMOS recordatorios
// a TODOS los autónomos. Si eres recargo equivalencia, no presentas 303
// pero igual te llega el aviso "presenta tu 303" → te confunde.
//
// Esta función pura genera recordatorios SOLO para los modelos que aplican
// a TU régimen + TUS circunstancias.
// ============================================================================

export type TaxRegime =
  | 'GENERAL_PROFESIONAL' // profesional servicios, retiene IRPF, hace 130
  | 'GENERAL_NO_PROFESIONAL' // empresarial, hace 303 sin 130
  | 'RECARGO_EQUIVALENCIA' // comercio minorista, NO hace 303
  | 'MODULOS' // estimación objetiva
  | 'IGIC_CANARIAS' // Canarias, hace 420 en vez de 303
  | 'TICKETBAI' // Euskadi, hace TicketBAI en vez de Verifactu
  | 'CB_SC'; // comunidad de bienes / sociedad civil

export interface UserProfile {
  regime: TaxRegime;
  /** Hace retenciones a profesionales/empleados (111) */
  hasWithholdings: boolean;
  /** Paga alquileres con retención (115) */
  paysRentWithRetention: boolean;
  /** Tiene operaciones intracomunitarias (349) */
  hasIntracom: boolean;
  /** Tiene bienes en extranjero > 50k€ (720) */
  hasForeignAssets: boolean;
  /** Es comunero/socio de CB/SC */
  isCommunityMember: boolean;
  /** Año en que se dio de alta */
  freelanceStartYear?: number;
}

export type ReminderType =
  | 'modelo-303'
  | 'modelo-130'
  | 'modelo-111'
  | 'modelo-115'
  | 'modelo-349'
  | 'modelo-390'
  | 'modelo-347'
  | 'modelo-720'
  | 'modelo-184'
  | 'modelo-100'
  | 'modelo-420-igic'
  | 'ticketbai'
  | 'iae'
  | 'retencion-7-vs-15';

export interface FiscalReminder {
  kind: ReminderType;
  label: string;
  /** Próxima fecha límite que aplica al usuario */
  nextDueDate: string;
  /** Días que quedan */
  daysRemaining: number;
  /** Mensaje específico al usuario (NO genérico) */
  personalizedMessage: string;
  /** Severidad — depende de proximidad y aplicabilidad */
  severity: 'info' | 'warning' | 'urgent';
  /** Norma que aplica */
  reference: string;
}

export interface PersonalRemindersInput {
  profile: UserProfile;
  /** Año fiscal actual */
  year: number;
  /** Fecha actual */
  today?: Date;
}

function daysBetween(a: Date, b: Date): number {
  return Math.ceil((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

function nextQuarterDeadline(
  year: number,
  today: Date,
  model: 'iva' | 'irpf',
): { date: string; quarter: number } {
  // 303 e IRPF 130 cierran el día 20 del mes siguiente al trimestre.
  // Q4 cierra el 30 de enero del año siguiente.
  const deadlines = [
    { quarter: 1, monthIdx: 3, day: 20 }, // Q1 cierra 20 abril
    { quarter: 2, monthIdx: 6, day: 20 }, // Q2 cierra 20 julio
    { quarter: 3, monthIdx: 9, day: 20 }, // Q3 cierra 20 octubre
    { quarter: 4, monthIdx: 0, day: 30, yearOffset: 1 }, // Q4 cierra 30 enero año siguiente
  ];
  for (const d of deadlines) {
    const deadlineYear = year + (d.yearOffset ?? 0);
    const date = new Date(Date.UTC(deadlineYear, d.monthIdx, d.day));
    if (date.getTime() > today.getTime()) {
      return { date: date.toISOString().slice(0, 10), quarter: d.quarter };
    }
  }
  // Si pasaron todos, devolver Q1 del año siguiente
  const nextDate = new Date(Date.UTC(year + 1, 3, 20));
  void model;
  return { date: nextDate.toISOString().slice(0, 10), quarter: 1 };
}

function severityFor(days: number): 'info' | 'warning' | 'urgent' {
  if (days <= 7) return 'urgent';
  if (days <= 30) return 'warning';
  return 'info';
}

export function buildPersonalReminders(input: PersonalRemindersInput): FiscalReminder[] {
  const today = input.today ?? new Date();
  const reminders: FiscalReminder[] = [];

  // 303 IVA — solo si NO es recargo equivalencia, NO es módulos, NO es IGIC
  if (
    input.profile.regime !== 'RECARGO_EQUIVALENCIA' &&
    input.profile.regime !== 'MODULOS' &&
    input.profile.regime !== 'IGIC_CANARIAS'
  ) {
    const { date, quarter } = nextQuarterDeadline(input.year, today, 'iva');
    const days = daysBetween(today, new Date(date));
    reminders.push({
      kind: 'modelo-303',
      label: `Modelo 303 IVA Q${quarter}`,
      nextDueDate: date,
      daysRemaining: days,
      personalizedMessage: `Te toca presentar el 303 del Q${quarter} antes del ${date}. Hay ${days} días.`,
      severity: severityFor(days),
      reference: 'Orden HAC/1604/2013',
    });
  }

  // 130 IRPF — solo profesionales (no en módulos, no recargo equivalencia)
  if (input.profile.regime === 'GENERAL_PROFESIONAL') {
    const { date, quarter } = nextQuarterDeadline(input.year, today, 'irpf');
    const days = daysBetween(today, new Date(date));
    reminders.push({
      kind: 'modelo-130',
      label: `Modelo 130 IRPF Q${quarter}`,
      nextDueDate: date,
      daysRemaining: days,
      personalizedMessage: `Pago fraccionado IRPF Q${quarter} antes del ${date}. Hay ${days} días.`,
      severity: severityFor(days),
      reference: 'Art. 109 RIRPF',
    });
  }

  // 111 retenciones — solo si hace
  if (input.profile.hasWithholdings) {
    const { date, quarter } = nextQuarterDeadline(input.year, today, 'irpf');
    const days = daysBetween(today, new Date(date));
    reminders.push({
      kind: 'modelo-111',
      label: `Modelo 111 retenciones Q${quarter}`,
      nextDueDate: date,
      daysRemaining: days,
      personalizedMessage: `Has retenido a profesionales/empleados — ingresar a Hacienda antes del ${date}.`,
      severity: severityFor(days),
      reference: 'Art. 99 LIRPF',
    });
  }

  // 115 alquileres — solo si paga
  if (input.profile.paysRentWithRetention) {
    const { date, quarter } = nextQuarterDeadline(input.year, today, 'irpf');
    const days = daysBetween(today, new Date(date));
    reminders.push({
      kind: 'modelo-115',
      label: `Modelo 115 alquileres Q${quarter}`,
      nextDueDate: date,
      daysRemaining: days,
      personalizedMessage: `Retención del alquiler de tu local — ingresar antes del ${date}.`,
      severity: severityFor(days),
      reference: 'Art. 100.1.g RIRPF',
    });
  }

  // 349 intracomunitario
  if (input.profile.hasIntracom) {
    const { date, quarter } = nextQuarterDeadline(input.year, today, 'iva');
    const days = daysBetween(today, new Date(date));
    reminders.push({
      kind: 'modelo-349',
      label: `Modelo 349 intracomunitario Q${quarter}`,
      nextDueDate: date,
      daysRemaining: days,
      personalizedMessage: `Has facturado a clientes UE este Q${quarter}. Modelo 349 antes del ${date}.`,
      severity: severityFor(days),
      reference: 'Art. 13-15 LIVA',
    });
  }

  // IGIC 420 si es Canarias
  if (input.profile.regime === 'IGIC_CANARIAS') {
    const { date, quarter } = nextQuarterDeadline(input.year, today, 'iva');
    const days = daysBetween(today, new Date(date));
    reminders.push({
      kind: 'modelo-420-igic',
      label: `Modelo 420 IGIC Q${quarter}`,
      nextDueDate: date,
      daysRemaining: days,
      personalizedMessage: `Tu IGIC del Q${quarter} antes del ${date}. Recuerda: en Canarias NO se hace el 303.`,
      severity: severityFor(days),
      reference: 'Decreto Foral Canarias',
    });
  }

  // 390 anual — sólo si presenta 303
  if (
    input.profile.regime !== 'RECARGO_EQUIVALENCIA' &&
    input.profile.regime !== 'MODULOS' &&
    input.profile.regime !== 'IGIC_CANARIAS'
  ) {
    const date390 = `${input.year + 1}-01-30`;
    const days390 = daysBetween(today, new Date(date390));
    if (days390 > 0 && days390 <= 90) {
      reminders.push({
        kind: 'modelo-390',
        label: 'Modelo 390 resumen anual IVA',
        nextDueDate: date390,
        daysRemaining: days390,
        personalizedMessage: `El 390 anual de ${input.year} cierra el ${date390}. Prepáralo cuando cierres Q4.`,
        severity: severityFor(days390),
        reference: 'Orden HAC/2007 modificada',
      });
    }
  }

  // 347 — anual febrero
  const date347 = `${input.year + 1}-02-28`;
  const days347 = daysBetween(today, new Date(date347));
  if (days347 > 0 && days347 <= 90) {
    reminders.push({
      kind: 'modelo-347',
      label: 'Modelo 347 operaciones >3.005,06€',
      nextDueDate: date347,
      daysRemaining: days347,
      personalizedMessage: `Declaración anual de operaciones >3.005,06€ con terceros — antes del ${date347}.`,
      severity: severityFor(days347),
      reference: 'RD 1065/2007',
    });
  }

  // 720 — abril
  if (input.profile.hasForeignAssets) {
    const date720 = `${input.year + 1}-03-31`;
    const days720 = daysBetween(today, new Date(date720));
    if (days720 > 0 && days720 <= 120) {
      reminders.push({
        kind: 'modelo-720',
        label: 'Modelo 720 bienes en extranjero',
        nextDueDate: date720,
        daysRemaining: days720,
        personalizedMessage: `Tienes bienes en extranjero >50k€. Modelo 720 obligatorio antes del ${date720}.`,
        severity: severityFor(days720),
        reference: 'Disposición adicional 18ª LGT',
      });
    }
  }

  // 184 CB/SC
  if (input.profile.regime === 'CB_SC' || input.profile.isCommunityMember) {
    const date184 = `${input.year + 1}-02-28`;
    const days184 = daysBetween(today, new Date(date184));
    if (days184 > 0 && days184 <= 90) {
      reminders.push({
        kind: 'modelo-184',
        label: 'Modelo 184 atribución de rentas',
        nextDueDate: date184,
        daysRemaining: days184,
        personalizedMessage: `Modelo 184 anual de tu CB/SC antes del ${date184}.`,
        severity: severityFor(days184),
        reference: 'Art. 86-90 LIRPF',
      });
    }
  }

  // 100 renta — abril-junio
  const date100 = `${input.year + 1}-06-30`;
  const days100 = daysBetween(today, new Date(date100));
  if (days100 > 0 && days100 <= 180) {
    reminders.push({
      kind: 'modelo-100',
      label: 'Renta IRPF (Modelo 100)',
      nextDueDate: date100,
      daysRemaining: days100,
      personalizedMessage: `Tu renta de ${input.year} se presenta entre abril y junio. Cierra el ${date100}.`,
      severity: severityFor(days100),
      reference: 'LIRPF',
    });
  }

  // Aviso retención 7% caducando (3 años)
  if (input.profile.freelanceStartYear) {
    const years = input.year - input.profile.freelanceStartYear;
    if (years >= 2 && years <= 3) {
      const endOfYear = `${input.year}-12-31`;
      const daysEnd = daysBetween(today, new Date(endOfYear));
      if (daysEnd > 0) {
        reminders.push({
          kind: 'retencion-7-vs-15',
          label: 'Tu retención 7% se acaba este año',
          nextDueDate: endOfYear,
          daysRemaining: daysEnd,
          personalizedMessage: `Llevas ${years} años como autónomo. Al cumplir 3, debes retener al 15% (no 7%). Avisa a tus clientes recurrentes.`,
          severity: 'warning',
          reference: 'Art. 95.1 RIRPF',
        });
      }
    }
  }

  // Ordenar por daysRemaining
  reminders.sort((a, b) => a.daysRemaining - b.daysRemaining);
  return reminders;
}
