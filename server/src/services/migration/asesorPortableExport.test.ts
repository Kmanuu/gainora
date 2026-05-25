import { describe, it, expect } from 'vitest';
import {
  buildSiiCsv,
  buildJsonContable,
  buildPgcCsv,
  exportAs,
  type ExportPayload,
} from './asesorPortableExport';

function payload(): ExportPayload {
  return {
    tenantInfo: { name: 'Manuel Laguna', taxId: '12345678Z', year: 2026 },
    invoices: [
      {
        number: 'A-2026-0001',
        date: '2026-01-15',
        clientName: 'Pedro García SL',
        clientTaxId: 'B98765432',
        netAmount: 1000,
        vatRate: 21,
        vatAmount: 210,
        irpfRate: 15,
        irpfAmount: 150,
        totalAmount: 1060,
      },
      {
        number: 'A-2026-0002',
        date: '2026-02-15',
        clientName: 'Test "con" comillas',
        clientTaxId: 'B11111111',
        netAmount: 500,
        vatRate: 10,
        vatAmount: 50,
        irpfRate: 0,
        irpfAmount: 0,
        totalAmount: 550,
      },
    ],
    expenses: [
      {
        id: 'E001',
        date: '2026-01-10',
        providerName: 'Movistar',
        providerTaxId: 'A78923125',
        netAmount: 50,
        vatRate: 21,
        vatAmount: 10.5,
        totalAmount: 60.5,
        category: 'SUMINISTROS',
      },
    ],
  };
}

describe('buildSiiCsv', () => {
  it('genera cabecera correcta', () => {
    const csv = buildSiiCsv(payload());
    expect(csv).toContain('Numero;Fecha;NIF Receptor');
    expect(csv).toContain('Base Imponible');
  });

  it('exporta facturas con datos correctos', () => {
    const csv = buildSiiCsv(payload());
    expect(csv).toContain('A-2026-0001;2026-01-15;B98765432');
    expect(csv).toContain('1000.00');
    expect(csv).toContain('150.00');
  });

  it('escapa comillas en nombres', () => {
    const csv = buildSiiCsv(payload());
    expect(csv).toContain('"Test ""con"" comillas"');
  });

  it('sección separada para gastos', () => {
    const csv = buildSiiCsv(payload());
    expect(csv).toContain('LIBRO REGISTRO FACTURAS RECIBIDAS');
    expect(csv).toContain('Movistar');
  });
});

describe('buildJsonContable', () => {
  it('JSON parseable con versión + generator', () => {
    const json = buildJsonContable(payload());
    const data = JSON.parse(json);
    expect(data.version).toBe('1.0');
    expect(data.generator).toBe('Gainora');
  });

  it('summary calcula totales', () => {
    const json = buildJsonContable(payload());
    const data = JSON.parse(json);
    expect(data.summary.totalInvoices).toBe(2);
    expect(data.summary.totalNetInvoiced).toBe(1500);
    expect(data.summary.totalVatCharged).toBe(260);
    expect(data.summary.totalIrpfWithheld).toBe(150);
    expect(data.summary.totalExpenses).toBe(1);
  });

  it('preserva tenantInfo', () => {
    const json = buildJsonContable(payload());
    const data = JSON.parse(json);
    expect(data.tenant.name).toBe('Manuel Laguna');
    expect(data.tenant.year).toBe(2026);
  });

  it('incluye invoices y expenses completos', () => {
    const json = buildJsonContable(payload());
    const data = JSON.parse(json);
    expect(data.invoices).toHaveLength(2);
    expect(data.expenses).toHaveLength(1);
  });
});

describe('buildPgcCsv', () => {
  it('cabecera PGC estándar', () => {
    const csv = buildPgcCsv(payload());
    expect(csv).toContain('Fecha;Cuenta;Concepto;Debe;Haber');
  });

  it('cuenta 477 para IVA repercutido', () => {
    const csv = buildPgcCsv(payload());
    expect(csv).toContain(';477;HP IVA repercutido');
  });

  it('cuenta 4751 solo si hay retención IRPF', () => {
    const csv = buildPgcCsv(payload());
    expect(csv).toContain(';4751;HP retención IRPF');
  });

  it('cuenta 472 para IVA soportado en gastos', () => {
    const csv = buildPgcCsv(payload());
    expect(csv).toContain(';472;HP IVA soportado');
  });

  it('cuenta 430 cliente y 705 ingreso', () => {
    const csv = buildPgcCsv(payload());
    expect(csv).toContain(';430;Cliente');
    expect(csv).toContain(';705;');
  });
});

describe('exportAs', () => {
  it('sii-excel devuelve CSV', () => {
    const r = exportAs('sii-excel', payload());
    expect(r).toContain('Numero;Fecha');
  });

  it('json-contable devuelve JSON parseable', () => {
    const r = exportAs('json-contable', payload());
    expect(() => JSON.parse(r)).not.toThrow();
  });

  it('pgc-csv devuelve formato PGC', () => {
    const r = exportAs('pgc-csv', payload());
    expect(r).toContain('Debe;Haber');
  });

  it('libro-registro-pdf devuelve texto summary', () => {
    const r = exportAs('libro-registro-pdf', payload());
    expect(r).toContain('LIBRO REGISTRO');
    expect(r).toContain('Manuel Laguna');
  });
});
