import { useState, useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { validateCsvImport, type CsvColumnSpec } from '@/lib/insights/csvImportValidator';
import Banner from '@/components/ui/Banner';
import Pill from '@/components/ui/Pill';
import { CheckCircle2, XCircle } from 'lucide-react';

const COLUMNS: CsvColumnSpec[] = [
  { name: 'nif', required: true, nonEmpty: true, type: 'nif', partOfUniqueKey: true },
  { name: 'nombre', required: true, nonEmpty: true },
  { name: 'email', required: false, type: 'email' },
  { name: 'importe', required: false, type: 'number' },
  { name: 'fecha', required: false, type: 'date' },
];

const EXAMPLES = {
  ok: `nif,nombre,email,importe,fecha
00000000T,Manuel Laguna,manuel@example.com,100.50,2026-05-25
B12345678,Acme S.L.,info@acme.com,200,2026-05-26
X0000000T,Mike Smith,m@s.com,50,2026-05-27`,
  broken: `nif,nombre,email,importe,fecha
99999999X,Persona inválida,not-an-email,abc,25/05/2026
B12345678,Cliente,a@b.com,100,2026-05-25
B12345678,Cliente duplicado,c@d.com,200,2026-05-26`,
};

export default function CsvValidatorLabPage() {
  const [csv, setCsv] = useState(EXAMPLES.ok);
  const result = useMemo(() => validateCsvImport(csv, { columns: COLUMNS }), [csv]);

  return (
    <LabPageShell
      title="Validador CSV import"
      category="Validación"
      description="Detecta encoding, BOM, cabeceras inválidas, tipos mal, NIF con checksum erróneo, duplicados, fila desalineada."
    >
      <div className="flex gap-2">
        <button
          onClick={() => setCsv(EXAMPLES.ok)}
          className="px-3 h-9 rounded-[8px] border border-[var(--color-border)] text-[13px] hover:bg-[var(--color-surface-alt)]"
        >
          CSV correcto
        </button>
        <button
          onClick={() => setCsv(EXAMPLES.broken)}
          className="px-3 h-9 rounded-[8px] border border-[var(--color-border)] text-[13px] hover:bg-[var(--color-surface-alt)]"
        >
          CSV con errores
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div>
          <h3 className="text-[14px] font-semibold mb-2">CSV (editable)</h3>
          <textarea
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
            rows={10}
            className="w-full font-mono text-[12px] p-3 rounded-[8px] border border-[var(--color-border-medium)] bg-[var(--color-surface)]"
          />
        </div>
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <Pill tone={result.ok ? 'green' : 'red'} size="md">
              {result.ok ? 'VÁLIDO' : 'CON ERRORES'}
            </Pill>
            <span className="text-[13px] text-[var(--color-text-secondary)]">
              {result.totalRows} filas · {result.validRows} válidas · {result.errorCount} errores
            </span>
          </div>
          <Banner variant="info" title="Encoding detectado">
            {result.encodingHint}
          </Banner>
          {result.issues.length > 0 && (
            <div className="p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[12px] max-h-[300px] overflow-y-auto">
              <h3 className="text-[14px] font-semibold mb-2">Issues</h3>
              <ul className="space-y-1.5">
                {result.issues.map((iss, i) => (
                  <li key={i} className="flex items-start gap-2 text-[12.5px]">
                    {iss.level === 'error' ? (
                      <XCircle className="w-4 h-4 text-[var(--color-red)] mt-0.5 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-[var(--color-orange)] mt-0.5 shrink-0" />
                    )}
                    <span>
                      {iss.row > 0 && (
                        <span className="font-mono text-[var(--color-text-tertiary)] mr-1">
                          L{iss.row}
                        </span>
                      )}
                      {iss.message}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {result.issues.length === 0 && (
            <Banner variant="success" title="Sin issues">
              El CSV se puede importar directamente.
            </Banner>
          )}
        </div>
      </div>
    </LabPageShell>
  );
}
