// ============================================================================
// CsvExportButton.tsx — Botón reutilizable para descargar exportes CSV
// ============================================================================
// Usa el accessToken de localStorage para hacer fetch autenticado, convierte
// la respuesta a Blob y lanza la descarga con el filename del header
// Content-Disposition (o uno por defecto si no viene).
// ============================================================================

import { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

interface CsvExportButtonProps {
  /** Endpoint relativo a /api, e.g. '/v1/invoices/export.csv'. */
  endpoint: string;
  /** Filename por defecto si el header no lo dice. */
  defaultFilename: string;
  /** Texto del botón. */
  label?: string;
  /** Variante de Button. */
  variant?: 'primary' | 'secondary' | 'ghost';
  /** Tamaño. */
  size?: 'sm' | 'md';
}

export default function CsvExportButton({
  endpoint,
  defaultFilename,
  label = 'Exportar CSV',
  variant = 'ghost',
  size = 'sm',
}: CsvExportButtonProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      const baseUrl = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';
      const res = await fetch(`${baseUrl}${endpoint}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) {
        let msg = `No se pudo descargar (${res.status})`;
        try {
          const errBody = (await res.json()) as { error?: { message?: string } };
          if (errBody?.error?.message) msg = errBody.error.message;
        } catch {
          /* respuesta no es JSON */
        }
        throw new Error(msg);
      }
      const blob = await res.blob();

      // Intentamos sacar el filename del header Content-Disposition.
      const disposition = res.headers.get('Content-Disposition') ?? '';
      const match = /filename="([^"]+)"/.exec(disposition);
      const filename = match ? match[1] : defaultFilename;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename ?? defaultFilename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      toast('success', 'Exportación descargada');
    } catch (e: unknown) {
      toast('error', e instanceof Error ? e.message : 'No se pudo exportar');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      variant={variant}
      size={size}
      onClick={handleClick}
      disabled={loading}
      icon={
        loading ? (
          <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2.2} />
        ) : (
          <Download className="w-4 h-4" strokeWidth={2.2} />
        )
      }
    >
      {label}
    </Button>
  );
}
