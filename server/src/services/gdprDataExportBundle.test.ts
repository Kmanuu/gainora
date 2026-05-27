import { describe, it, expect } from 'vitest';
import {
  csvEscape,
  toCsv,
  buildExportBundle,
  type ExportBundleInput,
} from './gdprDataExportBundle.js';

const sampleInput: ExportBundleInput = {
  account: {
    userId: 'u_1',
    email: 'manuel@example.com',
    fullName: 'Manuel Laguna',
    nif: '12345678Z',
    createdAt: '2026-01-01',
    settings: { lang: 'es', notif: true },
  },
  invoicesIssued: [
    {
      id: 'inv1',
      invoiceNumber: '2026/001',
      issueDate: '2026-03-15',
      customerNif: 'B12345678',
      customerName: 'Acme S.L.',
      base: 1000,
      vat: 210,
      total: 1210,
      status: 'PAID',
    },
  ],
  invoicesReceived: [],
  clients: [
    { id: 'c1', name: 'Acme S.L.', nif: 'B12345678', email: 'a@b.com', createdAt: '2026-01-01' },
  ],
  bankMovements: [],
  auditLog: [{ id: 'al1', timestamp: '2026-05-25T10:00:00Z', action: 'LOGIN', entity: 'session' }],
  taxFilings: [],
  generatedAt: new Date('2026-05-25T12:00:00Z'),
};

describe('csvEscape', () => {
  it('texto plano no escapa', () => {
    expect(csvEscape('hola')).toBe('hola');
  });
  it('comas se entrecomillan', () => {
    expect(csvEscape('a,b')).toBe('"a,b"');
  });
  it('comillas dobles se doblan', () => {
    expect(csvEscape('a"b')).toBe('"a""b"');
  });
  it('saltos de línea se entrecomillan', () => {
    expect(csvEscape('a\nb')).toBe('"a\nb"');
  });
  it('null y undefined → cadena vacía', () => {
    expect(csvEscape(null)).toBe('');
    expect(csvEscape(undefined)).toBe('');
  });
  it('números se serializan', () => {
    expect(csvEscape(123.45)).toBe('123.45');
  });
});

describe('toCsv', () => {
  it('cabecera + filas con CRLF', () => {
    const rows = [
      { a: 1, b: 'x' },
      { a: 2, b: 'y' },
    ];
    const csv = toCsv(rows, [
      { key: 'a', header: 'A' },
      { key: 'b', header: 'B' },
    ]);
    expect(csv).toBe('A,B\r\n1,x\r\n2,y\r\n');
  });
  it('sin filas → sólo cabecera', () => {
    const csv = toCsv<{ a: string }>([], [{ key: 'a', header: 'A' }]);
    expect(csv).toBe('A\r\n');
  });
});

describe('buildExportBundle', () => {
  it('genera 8 archivos', () => {
    const r = buildExportBundle(sampleInput);
    expect(r.files).toHaveLength(8);
    const names = r.files.map((f) => f.filename);
    expect(names).toContain('manifest.json');
    expect(names).toContain('account.json');
    expect(names).toContain('invoices.csv');
    expect(names).toContain('invoices_received.csv');
    expect(names).toContain('clients.csv');
    expect(names).toContain('bank_movements.csv');
    expect(names).toContain('audit_log.csv');
    expect(names).toContain('tax_filings.csv');
  });

  it('manifest tiene userId + counts', () => {
    const r = buildExportBundle(sampleInput);
    expect(r.manifest.userId).toBe('u_1');
    expect(r.manifest.counts.invoicesIssued).toBe(1);
    expect(r.manifest.counts.clients).toBe(1);
    expect(r.manifest.rgpdArticle).toContain('Art. 20');
  });

  it('manifest.json es JSON válido', () => {
    const r = buildExportBundle(sampleInput);
    const manifest = r.files.find((f) => f.filename === 'manifest.json')!;
    const parsed = JSON.parse(manifest.content);
    expect(parsed.userId).toBe('u_1');
  });

  it('account.json es JSON válido', () => {
    const r = buildExportBundle(sampleInput);
    const account = r.files.find((f) => f.filename === 'account.json')!;
    const parsed = JSON.parse(account.content);
    expect(parsed.email).toBe('manuel@example.com');
  });

  it('invoices.csv contiene la fila esperada', () => {
    const r = buildExportBundle(sampleInput);
    const invoices = r.files.find((f) => f.filename === 'invoices.csv')!;
    expect(invoices.content).toContain('2026/001');
    expect(invoices.content).toContain('Acme S.L.');
    expect(invoices.content).toContain('1210');
  });

  it('mimeType correcto', () => {
    const r = buildExportBundle(sampleInput);
    for (const f of r.files) {
      if (f.filename.endsWith('.json')) expect(f.mimeType).toBe('application/json');
      if (f.filename.endsWith('.csv')) expect(f.mimeType).toBe('text/csv');
    }
  });

  it('todos los CSV terminan en CRLF', () => {
    const r = buildExportBundle(sampleInput);
    const csvFiles = r.files.filter((f) => f.mimeType === 'text/csv');
    for (const f of csvFiles) {
      expect(f.content.endsWith('\r\n')).toBe(true);
    }
  });

  it('listas vacías producen CSV con sólo cabecera', () => {
    const r = buildExportBundle({
      ...sampleInput,
      invoicesReceived: [],
      bankMovements: [],
      taxFilings: [],
    });
    const received = r.files.find((f) => f.filename === 'invoices_received.csv')!;
    expect(received.content.split('\r\n').filter(Boolean)).toHaveLength(1);
  });

  it('comas en strings se escapan correctamente', () => {
    const r = buildExportBundle({
      ...sampleInput,
      clients: [{ id: 'c1', name: 'García, Pérez & Co.', nif: 'B11', createdAt: '2026-01-01' }],
    });
    const csv = r.files.find((f) => f.filename === 'clients.csv')!.content;
    expect(csv).toContain('"García, Pérez & Co."');
  });
});
