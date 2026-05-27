// ============================================================================
// GdprExportSection.tsx — Botón "Descargar mis datos" (RGPD art. 20)
// ============================================================================

import { useState } from 'react';
import { Download, ShieldCheck } from 'lucide-react';
import { buildExportBundle } from '@/lib/insights/gdprDataExportBundle';

interface Props {
  userEmail: string;
  userName: string;
  userNif: string;
  userCreatedAt?: string;
}

export default function GdprExportSection({ userEmail, userName, userNif, userCreatedAt }: Props) {
  const [busy, setBusy] = useState(false);

  function exportData() {
    setBusy(true);
    try {
      // Por ahora exportamos la versión "mínima" (sólo perfil + manifest).
      // Cuando integremos endpoints reales de invoices/clients, los inyectamos.
      const result = buildExportBundle({
        account: {
          userId: 'self',
          email: userEmail,
          fullName: userName,
          nif: userNif,
          createdAt: userCreatedAt ?? new Date().toISOString().slice(0, 10),
          settings: { language: 'es', timezone: 'Europe/Madrid' },
        },
        invoicesIssued: [],
        invoicesReceived: [],
        clients: [],
        bankMovements: [],
        auditLog: [],
        taxFilings: [],
      });

      // Generamos un único JSON con todo concatenado para simplicidad.
      const combined = {
        manifest: result.manifest,
        files: result.files.map((f) => ({
          filename: f.filename,
          contentPreview: f.content.slice(0, 500),
        })),
        note: 'Esta es la versión local mínima del export. La versión completa con todas tus facturas/clientes/movimientos requiere el endpoint backend /api/me/gdpr-export.',
      };

      const blob = new Blob([JSON.stringify(combined, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gainora-mis-datos-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-[10px] bg-[rgba(48,209,88,0.10)] text-[var(--color-green,#30D158)] inline-flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="flex-1">
          <h3 className="text-[15px] font-semibold text-[var(--color-text)]">
            Derecho de portabilidad (RGPD art. 20)
          </h3>
          <p className="text-[12.5px] text-[var(--color-text-secondary)] mt-1 leading-snug">
            Descarga todos tus datos personales en formato estructurado y mecánicamente legible.
            Versión local incluye perfil + manifest; versión completa con facturas/clientes
            pendiente de endpoint backend.
          </p>
          <button
            onClick={exportData}
            disabled={busy}
            className="mt-3 inline-flex items-center gap-1.5 h-9 px-3 rounded-[8px] bg-[var(--color-green,#30D158)] text-white text-[13px] font-semibold hover:opacity-90 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            {busy ? 'Generando…' : 'Descargar mis datos (JSON)'}
          </button>
        </div>
      </div>
    </div>
  );
}
