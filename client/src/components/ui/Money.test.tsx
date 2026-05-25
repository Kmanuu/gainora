import { describe, it, expect } from 'vitest';
import { formatMoney } from './Money';

describe('formatMoney', () => {
  it('formato es-ES con 2 decimales por defecto', () => {
    expect(formatMoney(1234.56)).toBe('1.234,56€');
  });

  it('sin símbolo si showSymbol false', () => {
    expect(formatMoney(1000, { showSymbol: false })).toBe('1.000,00');
  });

  it('0 decimales si decimals 0', () => {
    expect(formatMoney(1234.56, { decimals: 0 })).toBe('1.235€');
  });

  it('número negativo', () => {
    expect(formatMoney(-99.99)).toBe('-99,99€');
  });

  it('cero', () => {
    expect(formatMoney(0)).toBe('0,00€');
  });

  it('miles separados con punto', () => {
    expect(formatMoney(1000000)).toBe('1.000.000,00€');
  });
});
