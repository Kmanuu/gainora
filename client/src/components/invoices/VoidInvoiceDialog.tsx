// ============================================================================
// VoidInvoiceDialog.tsx — Anular factura + elegir motivo de rectificación
// ============================================================================
// Completa la Opción D del debate de las 5 visiones sobre rectificativas
// (memoria: project_roadmap_master, sección Hallazgo #5). El backend acepta
// `reason` en POST /invoices/:id/void desde la PR #24; este diálogo expone
// los 5 motivos al usuario con microcopy en castellano humano (Adriana lo
// aprobó).
//
// Comportamiento:
//  - Default seleccionado: POST_DISCOUNT (el más común y menos peligroso).
//  - MATERIAL_ERROR muestra un AVISO ROJO advirtiendo que puede requerir
//    declaración complementaria si el 303 ya está presentado.
//  - INSOLVENCY informa de los plazos especiales (Art. 15.4 RD 1619/2012).
// ============================================================================

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';
import Button from '@/components/ui/Button';

export type RectificationReason =
  | 'MATERIAL_ERROR'
  | 'POST_DISCOUNT'
  | 'POST_PRICE_CHANGE'
  | 'RETURN'
  | 'INSOLVENCY';

interface ReasonOption {
  value: RectificationReason;
  label: string;
  description: string;
  /** Cuando se selecciona este motivo, mostrar este aviso. */
  warning?: string;
}

const REASONS: ReasonOption[] = [
  {
    value: 'POST_DISCOUNT',
    label: 'Le hice un descuento o rebaja después',
    description:
      'Por ejemplo, accedí a bajar el precio por reclamación o por fidelización. Esta rectificativa se aplica al trimestre en que la emitas.',
  },
  {
    value: 'POST_PRICE_CHANGE',
    label: 'Cambiamos el precio convenido',
    description:
      'Acordamos un precio distinto al de la factura original tras un cambio en el alcance o en las condiciones. Se aplica al trimestre actual.',
  },
  {
    value: 'RETURN',
    label: 'Mi cliente devolvió la mercancía o servicio',
    description:
      'Devolución total o parcial. La rectificativa lleva los importes negativos. Se aplica al trimestre actual.',
  },
  {
    value: 'MATERIAL_ERROR',
    label: 'Me equivoqué al rellenarla (NIF, importe, fecha…)',
    description:
      'Error material en la factura original. Esta rectificativa se aplica al trimestre de la factura ORIGINAL — no al actual.',
    warning:
      'Si el 303 del trimestre original ya está presentado a la AEAT, deberás presentar una declaración complementaria (RD 1619/2012 Art. 15.1).',
  },
  {
    value: 'INSOLVENCY',
    label: 'Mi cliente entró en concurso o no me paga',
    description:
      'Modificación de la base imponible por créditos incobrables. Plazos especiales según Art. 15.4 RD 1619/2012.',
    warning:
      'Verifica que cumples los requisitos del Art. 80 LIVA (instar al cobro, declarar concurso del deudor o transcurso del plazo legal).',
  },
];

interface Props {
  open: boolean;
  onClose: () => void;
  invoiceLabel: string;
  onConfirm: (reason: RectificationReason) => Promise<void>;
}

export default function VoidInvoiceDialog({ open, onClose, invoiceLabel, onConfirm }: Props) {
  const [reason, setReason] = useState<RectificationReason>('POST_DISCOUNT');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setReason('POST_DISCOUNT');
    setSubmitting(false);
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, onClose, submitting]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  if (!open) return null;

  const selected = REASONS.find((r) => r.value === reason)!;

  async function handleConfirm() {
    setSubmitting(true);
    try {
      await onConfirm(reason);
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Anular factura ${invoiceLabel}`}
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
    >
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[4px] animate-fade-in"
        onClick={() => !submitting && onClose()}
      />
      <div
        className="relative w-full max-w-[520px] bg-[var(--color-bg)] rounded-[16px] border border-[var(--color-border)] shadow-[var(--shadow-floating)] max-h-[90dvh] flex flex-col"
        style={{ animation: 'scaleIn 0.18s cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
      >
        <div className="flex items-start justify-between px-5 pt-5 pb-3 border-b border-[var(--color-border)]">
          <div>
            <h2 className="text-[17px] font-semibold text-[var(--color-text)] tracking-tight">
              Anular factura {invoiceLabel}
            </h2>
            <p className="text-[12.5px] text-[var(--color-text-secondary)] mt-0.5">
              Vamos a generar una rectificativa. Cuéntanos qué pasó.
            </p>
          </div>
          <button
            onClick={() => !submitting && onClose()}
            disabled={submitting}
            aria-label="Cerrar"
            className="w-8 h-8 rounded-full bg-[rgba(0,0,0,0.06)] dark:bg-[rgba(255,255,255,0.08)] flex items-center justify-center text-[var(--color-text-secondary)] disabled:opacity-40"
          >
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2">
          {REASONS.map((r) => {
            const isSelected = r.value === reason;
            return (
              <button
                key={r.value}
                type="button"
                onClick={() => setReason(r.value)}
                className={`w-full text-left rounded-[10px] border px-3.5 py-3 transition-colors ${
                  isSelected
                    ? 'border-[var(--color-blue)] bg-[var(--color-blue-subtle)]'
                    : 'border-[var(--color-border)] hover:bg-[var(--color-surface)]'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div
                    className={`shrink-0 mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      isSelected
                        ? 'border-[var(--color-blue)] bg-[var(--color-blue)]'
                        : 'border-[var(--color-border-medium)]'
                    }`}
                  >
                    {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </div>
                  <div className="flex-1">
                    <p className="text-[13.5px] font-medium text-[var(--color-text)]">{r.label}</p>
                    <p className="text-[12px] text-[var(--color-text-secondary)] mt-0.5">
                      {r.description}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}

          {selected.warning && (
            <div className="flex items-start gap-2 p-3 rounded-[10px] bg-[var(--color-orange-subtle)] border border-[rgba(255,149,0,0.30)] mt-3">
              <AlertTriangle
                className="w-4 h-4 text-[var(--color-orange)] mt-0.5 shrink-0"
                strokeWidth={2.2}
              />
              <p className="text-[12px] text-[var(--color-text)]">{selected.warning}</p>
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t border-[var(--color-border)] bg-[var(--color-surface)] flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={handleConfirm} loading={submitting}>
            Anular y generar rectificativa
          </Button>
        </div>

        <style>{`
            @keyframes scaleIn {
              from { transform: scale(0.96); opacity: 0; }
              to { transform: scale(1); opacity: 1; }
            }
          `}</style>
      </div>
    </div>,
    document.body,
  );
}
