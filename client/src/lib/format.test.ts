import { describe, it, expect, vi, afterEach } from 'vitest';
import { fmt, fmtDuration, fmtHours, fmtTimer, toNum, fmtCurrency, greeting } from './format';

// ============================================================================
// fmt — locale es-ES
// ============================================================================
describe('fmt', () => {
  it('formatea con 2 decimales por defecto y separador decimal en coma', () => {
    // Nota: el separador de miles puede o no aparecer según el ICU del runtime.
    // El contrato firme es: 2 decimales + decimal ","
    expect(fmt(1234.5)).toMatch(/^1\.?234,50$/);
    expect(fmt(99.5)).toBe('99,50');
  });

  it('respeta el número de decimales solicitado', () => {
    expect(fmt(1.23, 2)).toBe('1,23');
    expect(fmt(1.5, 0)).toBe('2'); // half-to-even → 2
  });

  it('formatea 0 correctamente', () => {
    expect(fmt(0)).toBe('0,00');
  });
});

// ============================================================================
// fmtDuration — minutos → "Xh Ym" / "Xs" / "Xm"
// ============================================================================
describe('fmtDuration', () => {
  it('0 minutos → "0m"', () => {
    expect(fmtDuration(0)).toBe('0m');
  });

  it('negativos → "0m" (defensivo)', () => {
    expect(fmtDuration(-5)).toBe('0m');
  });

  it('NaN → "0m"', () => {
    expect(fmtDuration(NaN)).toBe('0m');
  });

  it('menos de 1 minuto → segundos', () => {
    // 0.5 min = 30s
    expect(fmtDuration(0.5)).toBe('30s');
  });

  it('minutos sueltos → "Xm"', () => {
    expect(fmtDuration(15)).toBe('15m');
  });

  it('horas exactas → "Xh"', () => {
    expect(fmtDuration(120)).toBe('2h');
  });

  it('horas y minutos → "Xh Ym"', () => {
    expect(fmtDuration(125)).toBe('2h 5m');
  });
});

// ============================================================================
// fmtHours — minutos → "X.Yh"
// ============================================================================
describe('fmtHours', () => {
  it('60 min → "1,0h"', () => {
    expect(fmtHours(60)).toBe('1,0h');
  });

  it('90 min → "1,5h"', () => {
    expect(fmtHours(90)).toBe('1,5h');
  });

  it('admite custom decimals', () => {
    expect(fmtHours(90, 2)).toBe('1,50h');
  });
});

// ============================================================================
// fmtTimer — segundos → "HH:MM:SS"
// ============================================================================
describe('fmtTimer', () => {
  it('0 segundos → "00:00:00"', () => {
    expect(fmtTimer(0)).toBe('00:00:00');
  });

  it('1 hora exacta → "01:00:00"', () => {
    expect(fmtTimer(3600)).toBe('01:00:00');
  });

  it('1h 23m 45s → "01:23:45"', () => {
    expect(fmtTimer(3600 + 23 * 60 + 45)).toBe('01:23:45');
  });

  it('rellena con ceros (8s → "00:00:08")', () => {
    expect(fmtTimer(8)).toBe('00:00:08');
  });
});

// ============================================================================
// toNum — coerción segura a number
// ============================================================================
describe('toNum', () => {
  it('null → 0', () => {
    expect(toNum(null)).toBe(0);
  });

  it('undefined → 0', () => {
    expect(toNum(undefined)).toBe(0);
  });

  it('number → number tal cual', () => {
    expect(toNum(42)).toBe(42);
    expect(toNum(0)).toBe(0);
    expect(toNum(-3.14)).toBe(-3.14);
  });

  it('string numérico → number', () => {
    expect(toNum('42')).toBe(42);
    expect(toNum('3.14')).toBe(3.14);
  });

  it('string vacía → 0', () => {
    expect(toNum('')).toBe(0);
  });

  it('string no numérica → 0 (defensivo, no NaN)', () => {
    expect(toNum('hola')).toBe(0);
  });
});

// ============================================================================
// fmtCurrency
// ============================================================================
describe('fmtCurrency', () => {
  it('100 → "100,00 €"', () => {
    expect(fmtCurrency(100)).toBe('100,00 €');
  });

  it('admite custom decimals', () => {
    expect(fmtCurrency(100, 0)).toBe('100 €');
  });

  it('0 → "0,00 €"', () => {
    expect(fmtCurrency(0)).toBe('0,00 €');
  });
});

// ============================================================================
// greeting — corte cultural (España, tras comida 14h, tras cena 21h)
// ============================================================================
describe('greeting', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function atHour(h: number) {
    vi.setSystemTime(new Date(2026, 4, 22, h, 30, 0));
  }

  it('8h → Buenos días', () => {
    vi.useFakeTimers();
    atHour(8);
    expect(greeting()).toBe('Buenos días');
  });

  it('13h (antes de comer) → Buenos días', () => {
    vi.useFakeTimers();
    atHour(13);
    expect(greeting()).toBe('Buenos días');
  });

  it('14h (justo después de comer) → Buenas tardes', () => {
    vi.useFakeTimers();
    atHour(14);
    expect(greeting()).toBe('Buenas tardes');
  });

  it('20h (entre tarde y cena) → Buenas tardes', () => {
    vi.useFakeTimers();
    atHour(20);
    expect(greeting()).toBe('Buenas tardes');
  });

  it('21h (tras cena en España) → Buenas noches', () => {
    vi.useFakeTimers();
    atHour(21);
    expect(greeting()).toBe('Buenas noches');
  });

  it('23h → Buenas noches', () => {
    vi.useFakeTimers();
    atHour(23);
    expect(greeting()).toBe('Buenas noches');
  });
});
