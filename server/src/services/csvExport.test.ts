// ============================================================================
// csvExport.test.ts — Builders puros de CSV español
// ============================================================================

import { describe, it, expect } from 'vitest';
import {
  escapeCsvField,
  formatNumberEs,
  formatDateEs,
  translateInvoiceStatus,
  translateTaxRegime,
  buildInvoicesCsv,
  buildClientsCsv,
  buildVariableCostsCsv,
  UTF8_BOM,
} from './csvExport.js';

describe('escapeCsvField', () => {
  it('campo simple sin caracteres especiales no se entrecomilla', () => {
    expect(escapeCsvField('hola')).toBe('hola');
  });

  it('campo con ; se entrecomilla', () => {
    expect(escapeCsvField('a;b')).toBe('"a;b"');
  });

  it('campo con comillas dobles se entrecomilla y duplica las "', () => {
    expect(escapeCsvField('dice "hola"')).toBe('"dice ""hola"""');
  });

  it('campo con salto de línea se entrecomilla', () => {
    expect(escapeCsvField('linea1\nlinea2')).toBe('"linea1\nlinea2"');
  });

  it('null y undefined devuelven string vacío', () => {
    expect(escapeCsvField(null)).toBe('');
    expect(escapeCsvField(undefined)).toBe('');
  });

  it('number se formatea estilo es (coma decimal)', () => {
    expect(escapeCsvField(123.45)).toBe('123,45');
  });
});

describe('formatNumberEs', () => {
  it('coma decimal, 2 decimales fijos', () => {
    expect(formatNumberEs(100)).toBe('100,00');
    expect(formatNumberEs(99.5)).toBe('99,50');
    expect(formatNumberEs(0.1)).toBe('0,10');
  });

  it('NaN devuelve 0', () => {
    expect(formatNumberEs(NaN)).toBe('0');
  });

  it('Infinity devuelve 0', () => {
    expect(formatNumberEs(Infinity)).toBe('0');
  });
});

describe('formatDateEs', () => {
  it('dd/mm/yyyy con padding', () => {
    expect(formatDateEs(new Date(Date.UTC(2026, 4, 3)))).toBe('03/05/2026');
    expect(formatDateEs(new Date(Date.UTC(2026, 11, 31)))).toBe('31/12/2026');
  });
});

describe('traducciones', () => {
  it('estado factura', () => {
    expect(translateInvoiceStatus('ISSUED')).toBe('Emitida');
    expect(translateInvoiceStatus('PAID')).toBe('Cobrada');
    expect(translateInvoiceStatus('UNKNOWN')).toBe('UNKNOWN');
  });

  it('régimen fiscal', () => {
    expect(translateTaxRegime('NATIONAL')).toBe('Nacional');
    expect(translateTaxRegime('EU_INTRA')).toBe('Intracomunitario');
    expect(translateTaxRegime('NON_EU')).toBe('Tercer país');
  });
});

describe('buildInvoicesCsv', () => {
  it('genera CSV con BOM UTF-8 y cabeceras correctas', () => {
    const csv = buildInvoicesCsv([]);
    expect(csv.startsWith(UTF8_BOM)).toBe(true);
    expect(csv).toContain('Número;Fecha emisión;Cliente;NIF;Base imponible');
  });

  it('escapa nombres de cliente con comas y separadores', () => {
    const csv = buildInvoicesCsv([
      {
        number: 'F2026-001',
        issueDate: new Date(Date.UTC(2026, 4, 15)),
        clientName: 'Acme; & Co',
        clientTaxId: 'B12345678',
        subtotalNet: 1000,
        totalVat: 210,
        totalIrpf: 150,
        totalGross: 1060,
        status: 'ISSUED',
        taxRegime: 'NATIONAL',
      },
    ]);
    expect(csv).toContain('"Acme; & Co"');
    expect(csv).toContain('15/05/2026');
    expect(csv).toContain('Emitida');
    expect(csv).toContain('Nacional');
    expect(csv).toContain('1000,00');
  });

  it('CSV vacío sólo lleva headers + newline', () => {
    const csv = buildInvoicesCsv([]);
    const lines = csv.replace(UTF8_BOM, '').split('\r\n');
    expect(lines[0]).toContain('Número');
    expect(lines[1]).toBe('');
  });
});

describe('buildClientsCsv', () => {
  it('campos opcionales nulos quedan vacíos', () => {
    const csv = buildClientsCsv([
      {
        name: 'Cliente Demo',
        taxId: null,
        email: null,
        phone: null,
        taxRegime: 'NATIONAL',
        hasSurcharge: false,
        createdAt: new Date(Date.UTC(2026, 0, 10)),
      },
    ]);
    expect(csv).toContain('Cliente Demo');
    expect(csv).toContain('Nacional');
    expect(csv).toContain('No');
    expect(csv).toContain('10/01/2026');
  });

  it('recargo equivalencia se traduce Sí/No', () => {
    const csv = buildClientsCsv([
      {
        name: 'A',
        taxId: null,
        email: null,
        phone: null,
        taxRegime: 'NATIONAL',
        hasSurcharge: true,
        createdAt: new Date(Date.UTC(2026, 0, 10)),
      },
    ]);
    expect(csv).toContain(';Sí;');
  });
});

describe('buildVariableCostsCsv', () => {
  it('inversión vs gasto corriente se traduce', () => {
    const csv = buildVariableCostsCsv([
      {
        date: new Date(Date.UTC(2026, 2, 20)),
        description: 'Pen drive',
        amount: 25,
        quantity: 1,
        vatRate: 21,
        priceIncludesVat: true,
        isInvestment: false,
      },
      {
        date: new Date(Date.UTC(2026, 2, 21)),
        description: 'MacBook',
        amount: 2500,
        quantity: 1,
        vatRate: 21,
        priceIncludesVat: true,
        isInvestment: true,
      },
    ]);
    expect(csv).toContain('Gasto corriente');
    expect(csv).toContain('Inversión');
    expect(csv).toContain('20/03/2026');
    expect(csv).toContain('21/03/2026');
  });
});
