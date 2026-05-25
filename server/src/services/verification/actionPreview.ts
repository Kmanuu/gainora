// ============================================================================
// actionPreview.ts — "Qué pasará si pulso esto" preview de acciones destructivas
// ============================================================================
// PLAN_UNICIDAD Ola U4.6 — Apple: en lugar de "¿estás seguro?" genérico,
// mostrar EXACTAMENTE qué va a pasar. Adriana lo necesita para reducir
// ansiedad fiscal.
//
// 5 acciones críticas cubiertas (las más solicitadas):
// 1. Anular factura
// 2. Eliminar cliente
// 3. Anular contrato
// 4. Modificar IRPF tenant
// 5. Modificar tax-criterion (devengo ↔ caja)
//
// Función pura: recibe acción + estado → lista de efectos previstos.
// ============================================================================

export type ActionKind =
  | 'void-invoice'
  | 'delete-client'
  | 'void-contract'
  | 'change-irpf-rate'
  | 'change-tax-criterion';

export interface ActionEffect {
  /** Tipo de efecto */
  kind: 'data-change' | 'tax-impact' | 'document-generation' | 'cascade' | 'warning';
  /** Mensaje humano */
  description: string;
  /** Si es reversible */
  reversible: boolean;
}

export interface ActionPreview {
  /** Resumen en 1 línea */
  summary: string;
  /** Efectos previstos */
  effects: ActionEffect[];
  /** Texto del botón de confirmación */
  confirmLabel: string;
  /** Severidad global de la acción */
  severity: 'info' | 'warning' | 'critical';
}

// ---------------------------------------------------------------------------
// Inputs específicos por acción
// ---------------------------------------------------------------------------

export interface VoidInvoiceInput {
  kind: 'void-invoice';
  invoiceLabel: string;
  invoiceTotal: number;
  invoiceQuarter: number;
  invoiceYear: number;
  currentTaxSummaryAmount: number;
  hasVerifactuSubmitted: boolean;
  rectificationReason:
    | 'MATERIAL_ERROR'
    | 'POST_DISCOUNT'
    | 'POST_PRICE_CHANGE'
    | 'RETURN'
    | 'INSOLVENCY';
}

export interface DeleteClientInput {
  kind: 'delete-client';
  clientName: string;
  invoiceCount: number;
  projectCount: number;
  outstandingInvoicesAmount: number;
}

export interface VoidContractInput {
  kind: 'void-contract';
  contractRef: string;
  monthlyAmount: number;
  pendingPayments: number;
}

export interface ChangeIrpfInput {
  kind: 'change-irpf-rate';
  currentRate: number;
  newRate: number;
  affectsRetroactively: boolean;
}

export interface ChangeTaxCriterionInput {
  kind: 'change-tax-criterion';
  current: 'ACCRUAL' | 'CASH';
  desired: 'ACCRUAL' | 'CASH';
  currentYearAlreadyFiled: boolean;
}

export type PreviewInput =
  | VoidInvoiceInput
  | DeleteClientInput
  | VoidContractInput
  | ChangeIrpfInput
  | ChangeTaxCriterionInput;

// ---------------------------------------------------------------------------
// Previews por tipo
// ---------------------------------------------------------------------------

function previewVoidInvoice(i: VoidInvoiceInput): ActionPreview {
  const effects: ActionEffect[] = [];
  effects.push({
    kind: 'document-generation',
    description: `Se generará automáticamente una factura rectificativa que anule la ${i.invoiceLabel}.`,
    reversible: false,
  });
  effects.push({
    kind: 'tax-impact',
    description: `El ${i.invoiceTotal.toFixed(2)}€ se restará del Q${i.invoiceQuarter} ${i.invoiceYear} (NO del trimestre actual). Tu modelo 303 de ese periodo cambia.`,
    reversible: false,
  });
  if (i.hasVerifactuSubmitted) {
    effects.push({
      kind: 'data-change',
      description:
        'La rectificativa se enviará a Verifactu como anulación. La factura original queda como ANULADA en la cadena hash.',
      reversible: false,
    });
  }
  if (i.invoiceQuarter !== currentQuarter()) {
    effects.push({
      kind: 'warning',
      description: `Si el Q${i.invoiceQuarter} ya está presentado en AEAT, podrías necesitar declaración complementaria. Tu asesor sabrá si toca.`,
      reversible: false,
    });
  }
  return {
    summary: `Anular factura ${i.invoiceLabel} (${i.invoiceTotal.toFixed(2)}€)`,
    effects,
    confirmLabel: 'Confirmar anulación y crear rectificativa',
    severity: 'critical',
  };
}

function previewDeleteClient(i: DeleteClientInput): ActionPreview {
  const effects: ActionEffect[] = [];
  if (i.invoiceCount > 0 || i.projectCount > 0) {
    effects.push({
      kind: 'cascade',
      description: `No se eliminará por seguridad: tiene ${i.invoiceCount} facturas y ${i.projectCount} proyectos asociados.`,
      reversible: true,
    });
    return {
      summary: `Eliminar cliente "${i.clientName}" — BLOQUEADO`,
      effects,
      confirmLabel: 'Cerrar',
      severity: 'warning',
    };
  }
  effects.push({
    kind: 'data-change',
    description: `Se eliminará el cliente "${i.clientName}". Como no tiene facturas ni proyectos, no afecta a ningún cálculo fiscal.`,
    reversible: false,
  });
  return {
    summary: `Eliminar cliente "${i.clientName}"`,
    effects,
    confirmLabel: 'Eliminar cliente',
    severity: 'warning',
  };
}

function previewVoidContract(i: VoidContractInput): ActionPreview {
  const effects: ActionEffect[] = [
    {
      kind: 'data-change',
      description: `El contrato ${i.contractRef} pasará a ANULADO. No se generarán más cobros recurrentes.`,
      reversible: true,
    },
  ];
  if (i.pendingPayments > 0) {
    effects.push({
      kind: 'cascade',
      description: `Hay ${i.pendingPayments} cobros pendientes asociados. Estos se mantienen y deberás resolverlos manualmente.`,
      reversible: false,
    });
  }
  effects.push({
    kind: 'tax-impact',
    description: `Dejas de devengar ${i.monthlyAmount.toFixed(2)}€/mes desde la fecha de anulación.`,
    reversible: false,
  });
  return {
    summary: `Anular contrato ${i.contractRef}`,
    effects,
    confirmLabel: 'Confirmar anulación de contrato',
    severity: 'warning',
  };
}

function previewChangeIrpf(i: ChangeIrpfInput): ActionPreview {
  const effects: ActionEffect[] = [
    {
      kind: 'data-change',
      description: `Tu retención IRPF cambia del ${(i.currentRate * 100).toFixed(0)}% al ${(i.newRate * 100).toFixed(0)}%.`,
      reversible: true,
    },
  ];
  if (i.affectsRetroactively) {
    effects.push({
      kind: 'tax-impact',
      description:
        'El cambio se aplicará a tus PRÓXIMAS facturas. Las ya emitidas NO se modifican (Art. 95 RIRPF: la retención se decide en la factura, no en el momento del cobro).',
      reversible: false,
    });
  }
  effects.push({
    kind: 'warning',
    description:
      'Avisa a tus clientes recurrentes del cambio antes de emitir la próxima factura para evitar reclamaciones por parte de ellos.',
    reversible: false,
  });
  return {
    summary: `Cambiar IRPF del ${(i.currentRate * 100).toFixed(0)}% al ${(i.newRate * 100).toFixed(0)}%`,
    effects,
    confirmLabel: 'Guardar nuevo tipo IRPF',
    severity: 'warning',
  };
}

function previewChangeTaxCriterion(i: ChangeTaxCriterionInput): ActionPreview {
  if (i.current === i.desired) {
    return {
      summary: 'Sin cambios — el criterio ya es ese',
      effects: [],
      confirmLabel: 'Cerrar',
      severity: 'info',
    };
  }
  const effects: ActionEffect[] = [];
  if (i.currentYearAlreadyFiled) {
    effects.push({
      kind: 'warning',
      description:
        'Has presentado al menos un trimestre de este año en el criterio actual. Cambiar mitad de año es COMPLEJO — habla con tu asesor antes de confirmar.',
      reversible: false,
    });
  }
  effects.push({
    kind: 'tax-impact',
    description:
      i.desired === 'CASH'
        ? 'A partir de ahora, IVA se devengará cuando cobres (no cuando emitas). Útil si te pagan tarde.'
        : 'A partir de ahora, IVA se devengará cuando emitas (no cuando cobres). El criterio estándar.',
    reversible: true,
  });
  effects.push({
    kind: 'data-change',
    description: `Los modelos 303 y 130 recalculan retroactivamente con el nuevo criterio. Revisa que cuadran antes de presentar el próximo.`,
    reversible: false,
  });
  return {
    summary: `Cambiar criterio fiscal de ${i.current} a ${i.desired}`,
    effects,
    confirmLabel: 'Confirmar cambio de criterio',
    severity: 'critical',
  };
}

function currentQuarter(today: Date = new Date()): number {
  return Math.floor(today.getMonth() / 3) + 1;
}

/**
 * Genera preview para cualquier acción crítica.
 */
export function previewAction(input: PreviewInput): ActionPreview {
  switch (input.kind) {
    case 'void-invoice':
      return previewVoidInvoice(input);
    case 'delete-client':
      return previewDeleteClient(input);
    case 'void-contract':
      return previewVoidContract(input);
    case 'change-irpf-rate':
      return previewChangeIrpf(input);
    case 'change-tax-criterion':
      return previewChangeTaxCriterion(input);
  }
}
