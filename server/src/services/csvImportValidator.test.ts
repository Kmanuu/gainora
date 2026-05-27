import { describe, it, expect } from 'vitest';
import { parseCsvLine, validateCsvImport, type CsvColumnSpec } from './csvImportValidator.js';

describe('parseCsvLine', () => {
  it('separador simple', () => {
    expect(parseCsvLine('a,b,c', ',')).toEqual(['a', 'b', 'c']);
  });

  it('comillas escapan separador', () => {
    expect(parseCsvLine('"a,b",c', ',')).toEqual(['a,b', 'c']);
  });

  it('comillas dobles dentro de comillas', () => {
    expect(parseCsvLine('"a""b",c', ',')).toEqual(['a"b', 'c']);
  });

  it('campo vacío', () => {
    expect(parseCsvLine('a,,c', ',')).toEqual(['a', '', 'c']);
  });

  it('separador punto y coma', () => {
    expect(parseCsvLine('a;b;c', ';')).toEqual(['a', 'b', 'c']);
  });

  it('separador tab', () => {
    expect(parseCsvLine('a\tb\tc', '\t')).toEqual(['a', 'b', 'c']);
  });
});

describe('validateCsvImport', () => {
  const COLUMNS: CsvColumnSpec[] = [
    { name: 'nif', required: true, nonEmpty: true, type: 'nif', partOfUniqueKey: true },
    { name: 'nombre', required: true, nonEmpty: true },
    { name: 'email', required: false, type: 'email' },
    { name: 'importe', required: false, type: 'number' },
    { name: 'fecha', required: false, type: 'date' },
  ];

  it('CSV correcto → ok=true', () => {
    const csv =
      'nif,nombre,email,importe,fecha\n' +
      '12345678Z,Manuel,manuel@example.com,100.50,2026-05-25\n' +
      'B12345678,Acme,a@b.com,200,2026-05-26\n';
    const r = validateCsvImport(csv, { columns: COLUMNS });
    expect(r.ok).toBe(true);
    expect(r.validRows).toBe(2);
    expect(r.totalRows).toBe(2);
    expect(r.errorCount).toBe(0);
  });

  it('falta columna requerida', () => {
    const csv = 'nombre,email\nManuel,manuel@example.com\n';
    const r = validateCsvImport(csv, { columns: COLUMNS });
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.message.includes('Falta columna obligatoria "nif"'))).toBe(true);
  });

  it('cabecera duplicada', () => {
    const csv = 'nif,nif,nombre\n12345678Z,X,Y\n';
    const r = validateCsvImport(csv, { columns: COLUMNS });
    expect(r.issues.some((i) => i.message.includes('duplicada'))).toBe(true);
  });

  it('celda obligatoria vacía → error', () => {
    const csv = 'nif,nombre\n,Manuel\n';
    const r = validateCsvImport(csv, { columns: COLUMNS });
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.message.includes('obligatoria'))).toBe(true);
  });

  it('número malformado', () => {
    const csv = 'nif,nombre,importe\n12345678Z,Manuel,no-es-numero\n';
    const r = validateCsvImport(csv, { columns: COLUMNS });
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.message.includes('parseable a número'))).toBe(true);
  });

  it('fecha malformada', () => {
    const csv = 'nif,nombre,fecha\n12345678Z,Manuel,25/05/2026\n';
    const r = validateCsvImport(csv, { columns: COLUMNS });
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.message.toLowerCase().includes('fecha'))).toBe(true);
  });

  it('email malformado', () => {
    const csv = 'nif,nombre,email\n12345678Z,Manuel,not-an-email\n';
    const r = validateCsvImport(csv, { columns: COLUMNS });
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.message.includes('email'))).toBe(true);
  });

  it('NIF inválido', () => {
    const csv = 'nif,nombre\n00000000A,Manuel\n';
    const r = validateCsvImport(csv, { columns: COLUMNS });
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.message.includes('NIF'))).toBe(true);
  });

  it('número de campos ≠ cabecera', () => {
    const csv = 'nif,nombre\n12345678Z,Manuel,extra\n';
    const r = validateCsvImport(csv, { columns: COLUMNS });
    expect(r.issues.some((i) => i.message.includes('número de campos'))).toBe(true);
  });

  it('duplicado en clave única', () => {
    const csv = 'nif,nombre\n12345678Z,Manuel\n12345678Z,Otro\n';
    const r = validateCsvImport(csv, { columns: COLUMNS });
    expect(r.issues.some((i) => i.message.includes('duplicado'))).toBe(true);
  });

  it('detecta BOM UTF-8', () => {
    const csv = '﻿nif,nombre\n12345678Z,Manuel\n';
    const r = validateCsvImport(csv, { columns: COLUMNS });
    expect(r.encodingHint).toBe('UTF-8 con BOM');
    expect(r.warningCount).toBeGreaterThanOrEqual(1);
  });

  it('detecta doble-encoded ISO-8859-1', () => {
    const csv = 'nif,nombre\n12345678Z,GarcÃ­a\n'; // "García" mal codificado
    const r = validateCsvImport(csv, { columns: COLUMNS });
    expect(r.encodingHint).toBe('POSIBLE_ISO_8859_1');
  });

  it('CSV vacío → error', () => {
    const r = validateCsvImport('', { columns: COLUMNS });
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.message.includes('vacío'))).toBe(true);
  });

  it('soporta separador ;', () => {
    const csv = 'nif;nombre\n12345678Z;Manuel\n';
    const r = validateCsvImport(csv, { columns: COLUMNS, separator: ';' });
    expect(r.ok).toBe(true);
  });

  it('detecta cabecera incorrecta vs columnas', () => {
    const csv = 'foo,bar\nx,y\n';
    const r = validateCsvImport(csv, { columns: COLUMNS });
    expect(r.detectedHeaders).toEqual(['foo', 'bar']);
    expect(r.issues.some((i) => i.message.includes('Falta columna'))).toBe(true);
  });

  it('issues llevan row 1-based', () => {
    const csv = 'nif,nombre\n12345678Z,Manuel\n,Vacío\n';
    const r = validateCsvImport(csv, { columns: COLUMNS });
    const issue = r.issues.find((i) => i.message.includes('obligatoria'));
    expect(issue?.row).toBe(3);
  });
});
