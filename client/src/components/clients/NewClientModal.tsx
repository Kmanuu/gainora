import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Client } from '@/types';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';

type FieldErrors = { name?: string; taxId?: string };

// NIF (8N+L), NIE (X/Y/Z + 7N + L), CIF (L + 7N + N/L)
const TAX_ID_RE =
  /^([0-9]{8}[A-Za-z]|[XYZxyz][0-9]{7}[A-Za-z]|[A-HJ-NP-SUVWa-hj-np-suvw][0-9]{7}[0-9A-Ja-j])$/;

function validateTaxId(raw: string): string | undefined {
  const v = raw.trim();
  if (!v) return undefined;
  if (!TAX_ID_RE.test(v)) return 'Formato no válido (ej. 12345678A, X1234567B, A1234567B)';
  return undefined;
}

/**
 * Modal de creación rápida de Cliente desde otros formularios (Project, Contract).
 * Devuelve el Client creado vía onCreated; el componente padre decide qué hacer
 * (ej. seleccionarlo automáticamente en su Select).
 */
export default function NewClientModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (c: Client) => void;
}) {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [taxId, setTaxId] = useState('');
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    if (open) {
      setName('');
      setTaxId('');
      setErrors({});
      setApiError('');
    }
  }, [open]);

  function clearError(field: keyof FieldErrors) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  async function submit() {
    const errs: FieldErrors = {};
    if (!name.trim()) errs.name = 'El nombre es obligatorio';
    const taxIdErr = validateTaxId(taxId);
    if (taxIdErr) errs.taxId = taxIdErr;

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setSaving(true);
    setApiError('');
    try {
      const created = await api.post<Client>('/v1/clients', {
        name: name.trim(),
        taxId: taxId.trim().toUpperCase() || null,
      });
      toast('success', 'Cliente creado');
      onCreated(created);
    } catch (e: unknown) {
      setApiError(e instanceof Error ? e.message : 'Error al crear el cliente');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nuevo cliente"
      subtitle="Datos básicos. Podrás completarlo desde la sección Clientes."
      width="sm"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" loading={saving} onClick={submit}>
            Crear cliente
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <Input
          label="Nombre *"
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (errors.name) clearError('name');
          }}
          error={errors.name}
        />
        <Input
          label="NIF / CIF"
          type="text"
          value={taxId}
          onChange={(e) => {
            setTaxId(e.target.value);
            if (errors.taxId) clearError('taxId');
          }}
          hint="Opcional. Necesario para facturación legal."
          error={errors.taxId}
        />
        {apiError && (
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-[10px] bg-[var(--color-red-subtle)] border border-[rgba(255,69,58,0.20)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-red)] shrink-0" />
            <p className="text-[13px] text-[#D93025] dark:text-[#FF6961]">{apiError}</p>
          </div>
        )}
      </div>
    </Modal>
  );
}
