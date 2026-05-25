import { describe, it, expect } from 'vitest';
import { parseBankCsv, detectBankFormat, dedupTransactions, CsvParseError } from './csvParser';

const SANTANDER_CSV = `Fecha;Fecha valor;Concepto;Importe;Saldo
15/05/2026;15/05/2026;Movistar fibra;-49,90;1234,56
14/05/2026;14/05/2026;Transferencia Pedro Garcia;500,00;1284,46
13/05/2026;13/05/2026;Compra Mercadona;-78,32;784,46`;

const BBVA_CSV = `Fecha;F.Valor;Movimiento;Importe;Saldo
2026-05-15;2026-05-15;Recibo Movistar;-49.90;1234.56
2026-05-14;2026-05-14;Ingreso transferencia;500.00;1284.46`;

describe('detectBankFormat', () => {
  it('detecta Santander por cabecera', () => {
    expect(detectBankFormat('Cliente Santander;Fecha;Importe')).toBe('santander');
  });

  it('detecta BBVA por keyword', () => {
    expect(detectBankFormat('Movimientos BBVA\nfecha;importe')).toBe('bbva');
  });

  it('detecta CaixaBank', () => {
    expect(detectBankFormat('Extracto CaixaBank\nfecha;importe')).toBe('caixabank');
  });

  it('detecta ING', () => {
    expect(detectBankFormat('Cuenta ING\ndate;amount')).toBe('ing');
  });

  it('detecta por columnas si no hay marca de banco', () => {
    expect(detectBankFormat('fecha operacion;concepto;importe')).toBe('santander');
  });

  it('devuelve auto si no detecta nada', () => {
    expect(detectBankFormat('xxx;yyy;zzz')).toBe('auto');
  });
});

describe('parseBankCsv', () => {
  it('parsea CSV Santander con 3 transacciones', () => {
    const txs = parseBankCsv(SANTANDER_CSV);
    expect(txs).toHaveLength(3);
    expect(txs[0]!.date).toBe('2026-05-15');
    expect(txs[0]!.amount).toBe(-49.9);
    expect(txs[0]!.description).toContain('Movistar');
  });

  it('parsea CSV BBVA con fechas ISO', () => {
    const txs = parseBankCsv(BBVA_CSV);
    expect(txs).toHaveLength(2);
    expect(txs[0]!.date).toBe('2026-05-15');
    expect(txs[0]!.amount).toBe(-49.9);
  });

  it('signo negativo se preserva (gasto)', () => {
    const txs = parseBankCsv(SANTANDER_CSV);
    expect(txs.filter((t) => t.amount < 0)).toHaveLength(2);
  });

  it('signo positivo se preserva (ingreso)', () => {
    const txs = parseBankCsv(SANTANDER_CSV);
    expect(txs.find((t) => t.amount > 0)?.amount).toBe(500);
  });

  it('parser español maneja "1.234,56"', () => {
    const csv = `Fecha;Concepto;Importe
01/01/2026;Test;1.234,56`;
    const txs = parseBankCsv(csv);
    expect(txs[0]!.amount).toBe(1234.56);
  });

  it('parser numérico maneja "1,234.56"', () => {
    const csv = `Fecha;Concepto;Importe
01/01/2026;Test;1234.56`;
    const txs = parseBankCsv(csv);
    expect(txs[0]!.amount).toBe(1234.56);
  });

  it('cada transacción tiene fingerprint único', () => {
    const txs = parseBankCsv(SANTANDER_CSV);
    const fps = new Set(txs.map((t) => t.fingerprint));
    expect(fps.size).toBe(txs.length);
  });

  it('fingerprint determinista (mismo input = mismo fingerprint)', () => {
    const txs1 = parseBankCsv(SANTANDER_CSV);
    const txs2 = parseBankCsv(SANTANDER_CSV);
    expect(txs1[0]!.fingerprint).toBe(txs2[0]!.fingerprint);
  });

  it('lanza si faltan columnas obligatorias', () => {
    const csv = `Fecha;OtraCol
01/01/2026;X`;
    expect(() => parseBankCsv(csv)).toThrow(CsvParseError);
  });

  it('CSV vacío devuelve array vacío', () => {
    expect(parseBankCsv('')).toEqual([]);
  });

  it('saltó líneas malformadas en vez de fallar', () => {
    const csv = `Fecha;Concepto;Importe
01/01/2026;OK;100
malformed line without delimiters
02/01/2026;OK2;200`;
    const txs = parseBankCsv(csv);
    expect(txs.length).toBeGreaterThanOrEqual(2);
  });

  it('extrae balance si está disponible', () => {
    const txs = parseBankCsv(SANTANDER_CSV);
    expect(txs[0]!.balance).toBe(1234.56);
  });

  it('extrae fecha valor si está disponible', () => {
    const txs = parseBankCsv(SANTANDER_CSV);
    expect(txs[0]!.valueDate).toBe('2026-05-15');
  });
});

describe('dedupTransactions', () => {
  it('detecta duplicados por fingerprint', () => {
    const existing = parseBankCsv(SANTANDER_CSV);
    const incoming = parseBankCsv(SANTANDER_CSV);
    const r = dedupTransactions(existing, incoming);
    expect(r.duplicateCount).toBe(3);
    expect(r.newTransactions).toHaveLength(0);
  });

  it('preserva transacciones nuevas', () => {
    const existing = parseBankCsv(SANTANDER_CSV);
    const newCsv = `Fecha;Fecha valor;Concepto;Importe;Saldo
16/05/2026;16/05/2026;Compra Carrefour;-30,00;750,00`;
    const incoming = parseBankCsv(newCsv);
    const r = dedupTransactions(existing, incoming);
    expect(r.duplicateCount).toBe(0);
    expect(r.newTransactions).toHaveLength(1);
  });

  it('mezcla de duplicados y nuevos', () => {
    const existing = parseBankCsv(SANTANDER_CSV);
    const mixed = `Fecha;Fecha valor;Concepto;Importe;Saldo
15/05/2026;15/05/2026;Movistar fibra;-49,90;1234,56
16/05/2026;16/05/2026;Nuevo movimiento;-100,00;1134,56`;
    const incoming = parseBankCsv(mixed);
    const r = dedupTransactions(existing, incoming);
    expect(r.duplicateCount).toBe(1);
    expect(r.newTransactions).toHaveLength(1);
  });
});
