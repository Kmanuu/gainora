// ============================================================================
// fiscalOpportunities.ts — Detección de oportunidades fiscales (reglas)
// ============================================================================
// PLAN_MARATON ola 6.1 — Diego exige el diferenciador "la app ve cosas
// que el usuario no ve". Reglas hardcoded que generan "insights" cuando
// detectan algo que el autónomo podría optimizar.
//
// Cada regla:
//   · Es función pura `Rule(input) → Insight[]`.
//   · Cita la norma o el motivo concreto.
//   · Devuelve severity (info/warning/critical).
//   · Indica acción sugerida en castellano humano.
//
// El orquestador (futuro controller) llama todas las reglas con un
// snapshot del tenant y publica los insights nuevos en la inbox.
// ============================================================================

export type InsightSeverity = 'info' | 'warning' | 'critical';

export interface Insight {
  ruleId: string;
  severity: InsightSeverity;
  title: string;
  body: string;
  /** Cita normativa o motivo */
  reference: string;
  /** Acción sugerida (humana) */
  suggestedAction: string;
  /** Datos auxiliares para el frontend (importes, ids referenciados) */
  metadata?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Input agregado del tenant — el orquestador rellena estos campos.
// ---------------------------------------------------------------------------

export interface TenantSnapshot {
  /** Año en que el autónomo se dio de alta como freelance */
  freelanceStartYear: number | null;
  /** % IRPF actual configurado en tenant.settings */
  currentIrpfRate: number | null;
  /** Ingresos por cliente del año en curso */
  incomeByClient: Map<string, number>;
  /** Total ingresos del año */
  totalIncomeYear: number;
  /** Gastos recurrentes detectados (mismo proveedor >3 meses seguidos) */
  recurringExpenseProviders: Map<string, { months: number; hasContract: boolean }>;
  /** Tipos de IVA aplicados al mismo concepto histórico */
  vatRatesByConcept: Map<string, Set<number>>;
  /** Facturas pendientes >60 días */
  overdueInvoices: { invoiceNumber: string; daysOverdue: number; amount: number }[];
  /** Año actual */
  currentYear: number;
}

// ---------------------------------------------------------------------------
// Reglas
// ---------------------------------------------------------------------------

/**
 * Regla 1: Nuevo autónomo (<3 años) reteniendo al 15% en vez de 7%.
 * Art. 95.1 RIRPF: durante los 3 primeros años, retención reducida.
 */
export function ruleNewAutonomoIrpfReduced(snapshot: TenantSnapshot): Insight[] {
  if (snapshot.freelanceStartYear == null) return [];
  if (snapshot.currentIrpfRate == null) return [];
  const yearsAsFreelance = snapshot.currentYear - snapshot.freelanceStartYear;
  if (yearsAsFreelance >= 0 && yearsAsFreelance < 3 && snapshot.currentIrpfRate >= 0.15) {
    return [
      {
        ruleId: 'new-autonomo-irpf-reduced',
        severity: 'warning',
        title: 'Podrías estar reteniendo al 7% en vez del 15%',
        body: `Llevas ${yearsAsFreelance} año${yearsAsFreelance === 1 ? '' : 's'} como autónomo. La ley permite retener al 7% durante los 3 primeros años — ahora mismo estás reteniendo al ${(snapshot.currentIrpfRate * 100).toFixed(0)}%.`,
        reference: 'Art. 95.1 RIRPF — reducción retención nuevos autónomos',
        suggestedAction:
          'Habla con tu cliente y modifica el % de retención en tus próximas facturas. Te ahorras IRPF que después tendrías que solicitar a Hacienda.',
        metadata: { yearsAsFreelance, currentRate: snapshot.currentIrpfRate, suggestedRate: 0.07 },
      },
    ];
  }
  return [];
}

/**
 * Regla 2: Dependencia económica >70% de un solo cliente.
 * Riesgo: TGSS puede recalificar como relación laboral encubierta
 * → cuotas de Seguridad Social del cliente, sanción al cliente.
 */
export function ruleClientConcentration(snapshot: TenantSnapshot): Insight[] {
  if (snapshot.totalIncomeYear <= 0) return [];
  const out: Insight[] = [];
  for (const [clientId, income] of snapshot.incomeByClient) {
    const pct = income / snapshot.totalIncomeYear;
    if (pct > 0.7) {
      out.push({
        ruleId: 'client-concentration-trade',
        severity: 'warning',
        title: 'Más del 70% de tu facturación viene de un solo cliente',
        body: `Este cliente representa el ${(pct * 100).toFixed(0)}% de tus ingresos del año. Si tu actividad parece "exclusiva" puede sonar a relación laboral encubierta y la TGSS puede recalificarla.`,
        reference: 'Criterio TGSS sobre falsos autónomos — RD 5/2000',
        suggestedAction:
          'Considera diversificar clientes o documentar muy bien tu independencia (horario propio, herramientas propias, varios clientes en cartera aunque sean menores).',
        metadata: { clientId, percentage: pct, income },
      });
    }
  }
  return out;
}

/**
 * Regla 3: Gasto recurrente sin contrato marco.
 * Riesgo: AEAT puede desestimar la deducción si no hay contrato que la
 * justifique cuando un mismo proveedor factura mes tras mes.
 */
export function ruleRecurringExpenseWithoutContract(snapshot: TenantSnapshot): Insight[] {
  const out: Insight[] = [];
  for (const [providerId, info] of snapshot.recurringExpenseProviders) {
    if (info.months >= 3 && !info.hasContract) {
      out.push({
        ruleId: 'recurring-expense-without-contract',
        severity: 'info',
        title: 'Gasto recurrente sin contrato firmado',
        body: `Llevas ${info.months} meses pagando a este proveedor y no tienes contrato marco firmado. En caso de inspección puede dificultar justificar la deducción.`,
        reference: 'Art. 28 LIRPF — gastos deducibles deben estar justificados',
        suggestedAction:
          'Considera firmar un contrato marco — incluso simple — que documente la relación y el alcance del servicio.',
        metadata: { providerId, months: info.months },
      });
    }
  }
  return out;
}

/**
 * Regla 4: Tipo IVA inconsistente para el mismo concepto.
 * Cuando el mismo concepto histórico aparece con tipos distintos
 * (21% y 10%, por ejemplo), probablemente hay un error.
 */
export function ruleInconsistentVatRate(snapshot: TenantSnapshot): Insight[] {
  const out: Insight[] = [];
  for (const [concept, rates] of snapshot.vatRatesByConcept) {
    if (rates.size > 1) {
      out.push({
        ruleId: 'inconsistent-vat-rate',
        severity: 'warning',
        title: `Tipo IVA inconsistente en "${concept}"`,
        body: `Has aplicado tipos distintos de IVA al mismo concepto (${Array.from(rates).join('%, ')}%). Revisa cuál es correcto — el otro puede estar mal y descuadra el 303.`,
        reference: 'Art. 90-91 LIVA — tipos aplicables por naturaleza del servicio',
        suggestedAction:
          'Revisa las facturas pasadas y unifica el tipo. Si descubres error, emite una rectificativa.',
        metadata: { concept, ratesFound: Array.from(rates) },
      });
    }
  }
  return out;
}

/**
 * Regla 5: Facturas vencidas >60 días — opciones de cobro.
 */
export function ruleOverdueInvoices(snapshot: TenantSnapshot): Insight[] {
  const out: Insight[] = [];
  for (const inv of snapshot.overdueInvoices) {
    if (inv.daysOverdue > 60) {
      out.push({
        ruleId: 'overdue-invoice-action',
        severity: inv.daysOverdue > 90 ? 'critical' : 'warning',
        title: `Factura ${inv.invoiceNumber} lleva ${inv.daysOverdue} días vencida`,
        body: `Son ${inv.amount.toFixed(2)}€ que no has cobrado. Más de 60 días suele indicar problema real, no olvido. Opciones legales: factoring, monitorio o IVA por impagados (Art. 80.Cuatro LIVA).`,
        reference: 'LMP 15/2010 — plazos morosidad comercial / Art. 80.Cuatro LIVA',
        suggestedAction:
          'Llama al cliente — si no hay respuesta, considera factoring, monitorio o modificar la base imponible IVA por impago.',
        metadata: {
          invoiceNumber: inv.invoiceNumber,
          daysOverdue: inv.daysOverdue,
          amount: inv.amount,
        },
      });
    }
  }
  return out;
}

/**
 * Regla 6: Te conviene activar el criterio de caja.
 * Si tienes muchas facturas pendientes pero estás en devengo, estás
 * pagando IVA por dinero que NO has cobrado. El criterio de caja
 * (Art. 163 LIVA) sólo paga lo cobrado.
 */
export function ruleConsiderCashCriterion(snapshot: TenantSnapshot): Insight[] {
  if (snapshot.overdueInvoices.length < 3) return [];
  const totalOverdue = snapshot.overdueInvoices.reduce((s, i) => s + i.amount, 0);
  if (totalOverdue < 3000) return [];
  return [
    {
      ruleId: 'consider-cash-criterion',
      severity: 'info',
      title: 'Considera activar el criterio de caja',
      body: `Tienes ${snapshot.overdueInvoices.length} facturas vencidas por ${totalOverdue.toFixed(2)}€. Estás pagando IVA por dinero que aún no has cobrado. El criterio de caja te permitiría pagarlo solo cuando cobras.`,
      reference: 'Art. 163 LIVA — criterio de caja (opcional)',
      suggestedAction:
        'Si tus clientes te suelen pagar tarde y tu volumen anual está por debajo de 2M€, valora cambiar al criterio de caja para el próximo año natural.',
      metadata: { overdueCount: snapshot.overdueInvoices.length, overdueAmount: totalOverdue },
    },
  ];
}

// ---------------------------------------------------------------------------
// Registry + orquestador
// ---------------------------------------------------------------------------

export const ALL_RULES = [
  ruleNewAutonomoIrpfReduced,
  ruleClientConcentration,
  ruleRecurringExpenseWithoutContract,
  ruleInconsistentVatRate,
  ruleOverdueInvoices,
  ruleConsiderCashCriterion,
] as const;

/**
 * Ejecuta TODAS las reglas y devuelve los insights ordenados por
 * severity (critical → warning → info).
 */
export function detectOpportunities(snapshot: TenantSnapshot): Insight[] {
  const all: Insight[] = [];
  for (const rule of ALL_RULES) {
    all.push(...rule(snapshot));
  }
  const order: Record<InsightSeverity, number> = { critical: 0, warning: 1, info: 2 };
  return all.sort((a, b) => order[a.severity] - order[b.severity]);
}
