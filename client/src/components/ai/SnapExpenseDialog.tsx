// ============================================================================
// SnapExpenseDialog.tsx — Captura de gasto por foto (M0.2)
// ============================================================================
// Diego: "única SaaS española de facturación con captura IA en plan base".
// Marcus: "el usuario SIEMPRE revisa antes de confirmar". El flujo:
//   1. El usuario pulsa "Snap foto" en la página de gastos.
//   2. El navegador abre la cámara en móvil (input capture=environment).
//   3. Tras la captura, mostramos la foto + spinner "Analizando…".
//   4. La IA devuelve los campos extraídos.
//   5. El usuario REVISA y EDITA si hace falta — confidence < 'high' lo
//      marca explícitamente.
//   6. Al confirmar, llamamos al endpoint normal de creación de gasto.
//
// SOLO sirve para gastos RECIBIDOS. Las facturas emitidas están reguladas
// por Verifactu y no se pueden digitalizar a posteriori.
// ============================================================================

import { useRef, useState } from 'react';
import { Camera, X, Loader2, AlertTriangle, Upload, Check } from 'lucide-react';
import clsx from 'clsx';
import { api } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';

interface Extraction {
  totalGross: number | null;
  totalNet: number | null;
  vatRate: number | null;
  date: string | null;
  supplier: string | null;
  supplierTaxId: string | null;
  description: string | null;
  suggestedCategory: string | null;
  confidence: 'high' | 'medium' | 'low';
  notes: string;
}

interface SnapResponse {
  success: boolean;
  extraction: Extraction;
  configured: boolean;
}

interface SnapExpenseDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export default function SnapExpenseDialog({ open, onClose, onCreated }: SnapExpenseDialogProps) {
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [extraction, setExtraction] = useState<Extraction | null>(null);
  const [creating, setCreating] = useState(false);

  // Campos editables — pre-rellenados con la extracción, pero el usuario manda.
  const [amount, setAmount] = useState('');
  const [vatRate, setVatRate] = useState('21');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [supplier, setSupplier] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');

  function reset() {
    setImagePreview(null);
    setExtraction(null);
    setAmount('');
    setVatRate('21');
    setDate(new Date().toISOString().slice(0, 10));
    setSupplier('');
    setDescription('');
    setCategory('');
  }

  function handleClose() {
    reset();
    onClose();
  }

  async function handleFileSelected(file: File) {
    setImagePreview(URL.createObjectURL(file));
    setAnalyzing(true);
    try {
      const base64 = await readBase64(file);
      const res = await api.post<SnapResponse>('/v1/snap-expense', {
        imageBase64: base64,
        mimeType: file.type,
      });
      setExtraction(res.extraction);
      // Pre-rellenamos los campos editables con lo que se vió.
      if (res.extraction.totalGross !== null) setAmount(String(res.extraction.totalGross));
      if (res.extraction.vatRate !== null) setVatRate(String(res.extraction.vatRate));
      if (res.extraction.date) setDate(res.extraction.date);
      if (res.extraction.supplier) setSupplier(res.extraction.supplier);
      if (res.extraction.description) setDescription(res.extraction.description);
      if (res.extraction.suggestedCategory) setCategory(res.extraction.suggestedCategory);
      if (!res.configured) {
        toast('info', 'Snap-Gasto no configurado en el servidor — rellena manualmente.');
      }
    } catch (e: unknown) {
      toast('error', e instanceof Error ? e.message : 'No pude analizar la foto');
      setExtraction(null);
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleCreate() {
    const amt = parseFloat(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast('error', 'Importe inválido — revisa antes de guardar');
      return;
    }
    if (!description.trim()) {
      toast('error', 'Pon una descripción breve del gasto');
      return;
    }
    setCreating(true);
    try {
      await api.post('/v1/variable-costs', {
        name: description.trim(),
        amount: amt,
        quantity: 1,
        priceIncludesVat: true, // El total bruto viene del ticket, ya con IVA.
        vatRate: parseFloat(vatRate) || 21,
        date,
        category: category.trim() || null,
        isInvestment: false,
        // Para que el supplier no se pierda, lo dejamos en la descripción
        // si no estaba ya. (Iteración futura: campo supplier propio en VarCost.)
        ...(supplier.trim() && !description.toLowerCase().includes(supplier.toLowerCase())
          ? { name: `${description.trim()} — ${supplier.trim()}` }
          : {}),
      });
      toast('success', 'Gasto creado desde foto');
      onCreated();
      handleClose();
    } catch (e: unknown) {
      toast('error', e instanceof Error ? e.message : 'No se pudo crear el gasto');
    } finally {
      setCreating(false);
    }
  }

  if (!open) return null;

  const showForm = extraction !== null;
  const lowConfidence = extraction?.confidence === 'low';
  const mediumConfidence = extraction?.confidence === 'medium';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Capturar gasto por foto"
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-[rgba(15,15,20,0.55)] backdrop-blur-sm animate-fade-in"
    >
      <div
        className="relative w-full max-w-[560px] max-h-[92vh] flex flex-col bg-[var(--color-surface)] rounded-[20px] overflow-hidden animate-fade-up"
        style={{ boxShadow: 'var(--shadow-floating)' }}
      >
        <header className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-[9px] flex items-center justify-center"
              style={{
                background: 'linear-gradient(135deg, #0A84FF 0%, #5E5CE6 100%)',
              }}
            >
              <Camera className="w-4 h-4 text-white" strokeWidth={2.2} />
            </div>
            <div>
              <p className="text-[15px] font-semibold text-[var(--color-text)] leading-tight">
                Snap-Gasto
              </p>
              <p className="text-[11.5px] text-[var(--color-text-tertiary)] leading-tight">
                Foto del ticket o factura recibida → datos pre-rellenados
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar"
            className="text-[var(--color-text-tertiary)] hover:text-[var(--color-text)] transition-colors"
          >
            <X className="w-5 h-5" strokeWidth={2} />
          </button>
        </header>

        <div className="overflow-y-auto flex-1 px-5 py-4 space-y-4">
          {!imagePreview && (
            <div className="text-center py-6">
              <div className="inline-flex w-14 h-14 rounded-[16px] bg-[var(--color-blue-subtle)] items-center justify-center mb-3">
                <Camera className="w-6 h-6 text-[var(--color-blue)]" strokeWidth={1.9} />
              </div>
              <h3 className="text-[16px] font-semibold text-[var(--color-text)]">
                Haz una foto del ticket
              </h3>
              <p className="text-[13px] text-[var(--color-text-secondary)] mt-1.5 max-w-[400px] mx-auto leading-relaxed">
                La IA lee importe, fecha, IVA y proveedor — tú revisas en 3 segundos y guardas. Sólo
                facturas <strong>recibidas</strong> (gastos), no las que tú emites.
              </p>
              <div className="mt-5 flex justify-center gap-2">
                <Button variant="primary" onClick={() => fileRef.current?.click()}>
                  <Camera className="w-4 h-4 mr-1.5" /> Hacer foto / Subir
                </Button>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic"
                capture="environment"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileSelected(file);
                }}
                className="hidden"
              />
              <p className="text-[11px] text-[var(--color-text-tertiary)] mt-4">
                Sin Verifactu para gastos. Los datos son orientativos, tú confirmas antes de
                guardar.
              </p>
            </div>
          )}

          {imagePreview && (
            <div className="rounded-[12px] overflow-hidden border border-[var(--color-border-medium)] bg-black">
              <img
                src={imagePreview}
                alt="Vista previa del ticket"
                className="w-full max-h-[280px] object-contain"
              />
            </div>
          )}

          {analyzing && (
            <div className="flex items-center gap-2 text-[13px] text-[var(--color-text-secondary)]">
              <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2.2} />
              Analizando la imagen…
            </div>
          )}

          {extraction && lowConfidence && (
            <div
              className="flex items-start gap-2 px-3 py-2 rounded-[10px] text-[12.5px]"
              style={{
                background: 'var(--color-orange-subtle)',
                color: 'var(--color-text)',
              }}
            >
              <AlertTriangle
                className="w-4 h-4 mt-0.5 shrink-0 text-[var(--color-orange)]"
                strokeWidth={2.2}
              />
              <div>
                <strong>Confianza baja.</strong>{' '}
                {extraction.notes || 'Revisa cada campo con atención antes de guardar.'}
              </div>
            </div>
          )}

          {extraction && mediumConfidence && extraction.notes && (
            <div
              className="flex items-start gap-2 px-3 py-2 rounded-[10px] text-[12.5px]"
              style={{
                background: 'var(--color-blue-subtle)',
                color: 'var(--color-text)',
              }}
            >
              <AlertTriangle
                className="w-4 h-4 mt-0.5 shrink-0 text-[var(--color-blue)]"
                strokeWidth={2.2}
              />
              <div>{extraction.notes}</div>
            </div>
          )}

          {showForm && (
            <div className="space-y-3">
              <p className="text-[11.5px] uppercase tracking-[0.05em] font-semibold text-[var(--color-text-tertiary)]">
                Revisa los datos
              </p>

              <Input
                label="Descripción del gasto"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Pintura y rodillos / Comida con cliente / etc."
              />

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Importe (con IVA)"
                  type="number"
                  step="0.01"
                  prefix="€"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
                <Select
                  label="IVA"
                  value={vatRate}
                  onChange={(e) => setVatRate(e.target.value)}
                  options={[
                    { value: '21', label: '21%' },
                    { value: '10', label: '10%' },
                    { value: '4', label: '4%' },
                    { value: '0', label: '0% (exento)' },
                  ]}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Fecha"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
                <Input
                  label="Categoría"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Materiales, Software…"
                />
              </div>

              <Input
                label="Proveedor"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="Razón social del emisor"
              />

              {extraction.supplierTaxId && (
                <p className="text-[11px] text-[var(--color-text-tertiary)]">
                  NIF detectado:{' '}
                  <code className="font-mono text-[var(--color-text-secondary)]">
                    {extraction.supplierTaxId}
                  </code>{' '}
                  (no se guarda en este gasto — usa el cliente/proveedor en su ficha si lo
                  necesitas)
                </p>
              )}
            </div>
          )}
        </div>

        {showForm && (
          <footer className="flex items-center justify-between gap-2 px-5 py-3 border-t border-[var(--color-border)]">
            <button
              type="button"
              onClick={() => {
                reset();
                fileRef.current?.click();
              }}
              className="text-[12.5px] font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
            >
              <Upload className="w-3.5 h-3.5 inline mr-1" strokeWidth={2.2} />
              Otra foto
            </button>
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={handleClose}>
                Cancelar
              </Button>
              <Button variant="primary" loading={creating} onClick={handleCreate}>
                <Check className="w-4 h-4 mr-1" strokeWidth={2.2} /> Crear gasto
              </Button>
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}

function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('No se pudo leer la imagen'));
        return;
      }
      // El FileReader devuelve "data:image/jpeg;base64,XXXXXX" — quitamos
      // el prefijo para enviar sólo la parte base64 al backend.
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error('Lectura de imagen falló'));
    reader.readAsDataURL(file);
  });
}
