import { useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { buildExportBundle } from '@/lib/insights/gdprDataExportBundle';
import Button from '@/components/ui/Button';
import Banner from '@/components/ui/Banner';
import Pill from '@/components/ui/Pill';
import { Download } from 'lucide-react';

export default function GdprExportLabPage() {
  const result = useMemo(
    () =>
      buildExportBundle({
        account: {
          userId: 'u_demo',
          email: 'manuel@gainora.app',
          fullName: 'Manuel Laguna',
          nif: '00000000T',
          address: 'Calle Mayor 1, Madrid',
          createdAt: '2025-01-15',
          settings: { lang: 'es', timezone: 'Europe/Madrid', notifEmail: true },
        },
        invoicesIssued: [
          {
            id: 'inv1',
            invoiceNumber: '2026/001',
            issueDate: '2026-03-15',
            customerNif: 'B12345678',
            customerName: 'Acme',
            base: 1000,
            vat: 210,
            total: 1210,
            status: 'PAID',
          },
          {
            id: 'inv2',
            invoiceNumber: '2026/002',
            issueDate: '2026-04-10',
            customerNif: 'B22334455',
            customerName: 'Tech Inc',
            base: 500,
            vat: 105,
            total: 605,
            status: 'PENDING',
          },
        ],
        invoicesReceived: [
          {
            id: 'g1',
            invoiceNumber: 'F-2026-101',
            issueDate: '2026-03-01',
            customerNif: 'A12345678',
            customerName: 'Iberdrola',
            base: 80,
            vat: 16.8,
            total: 96.8,
            status: 'PAID',
          },
        ],
        clients: [
          {
            id: 'c1',
            name: 'Acme S.L.',
            nif: 'B12345678',
            email: 'a@b.com',
            createdAt: '2025-09-01',
          },
          { id: 'c2', name: 'García, Pérez & Co.', nif: 'B22334455', createdAt: '2026-01-15' },
        ],
        bankMovements: [
          {
            id: 'm1',
            date: '2026-05-01',
            description: 'Movistar Fusión',
            amount: -75,
            category: 'SUMINISTROS',
          },
        ],
        auditLog: [
          { id: 'al1', timestamp: '2026-05-25T10:00:00Z', action: 'LOGIN', entity: 'session' },
        ],
        taxFilings: [
          {
            id: 'tf1',
            model: 'MOD_303',
            fiscalYear: 2026,
            quarter: 1,
            submittedAt: '2026-04-19',
            status: 'ACCEPTED',
          },
        ],
      }),
    [],
  );

  function downloadFile(name: string, content: string, mimeType: string) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <LabPageShell
      title="Export RGPD art. 20"
      category="Asesor"
      description="Empaquetado de toda la información del usuario en 8 archivos JSON+CSV listos para descargar. Cumple derecho de portabilidad."
    >
      <Banner variant="info" title="Derecho de portabilidad (RGPD art. 20)">
        Cualquier usuario puede solicitar todos sus datos en formato estructurado, comúnmente usado
        y mecánicamente legible. Aquí está la implementación pura — el ZIP final lo crea el
        controller con archiver.
      </Banner>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {result.files.map((f) => (
          <div
            key={f.filename}
            className="p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[12px]"
          >
            <div className="flex items-center justify-between mb-2">
              <p className="font-mono text-[12px] font-semibold truncate">{f.filename}</p>
              <Pill tone={f.mimeType === 'application/json' ? 'blue' : 'green'} size="sm">
                {f.filename.endsWith('.json') ? 'JSON' : 'CSV'}
              </Pill>
            </div>
            <p className="text-[11px] text-[var(--color-text-tertiary)] mb-2">
              {f.content.length} bytes · {f.content.split('\n').length} líneas
            </p>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => downloadFile(f.filename, f.content, f.mimeType)}
            >
              <Download className="w-3 h-3 mr-1" />
              Descargar
            </Button>
          </div>
        ))}
      </div>

      <details className="bg-[var(--color-surface-alt)] p-4 rounded-[10px]">
        <summary className="cursor-pointer text-[13px] font-medium">manifest.json</summary>
        <pre className="text-[11px] font-mono mt-3 overflow-x-auto">
          {JSON.stringify(result.manifest, null, 2)}
        </pre>
      </details>
    </LabPageShell>
  );
}
