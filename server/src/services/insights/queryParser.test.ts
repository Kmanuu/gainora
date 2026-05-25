import { describe, it, expect } from 'vitest';
import { parseQuery } from './queryParser';

const TODAY = new Date('2026-05-15');

describe('parseQuery — castellano natural', () => {
  it('"gastos de comida en febrero" → expenses + categoría + mes', () => {
    const p = parseQuery('gastos de comida en febrero', { today: TODAY });
    expect(p.intent).toBe('search-expenses');
    expect(p.category).toBe('COMIDA');
    expect(p.dateRange?.humanLabel).toBe('febrero');
    expect(p.dateRange?.from).toBe('2026-02-01');
    expect(p.dateRange?.to).toBe('2026-02-28');
  });

  it('"qué pagué a Movistar el año pasado" → expenses + party + año pasado', () => {
    const p = parseQuery('qué pagué a Movistar el año pasado', { today: TODAY });
    expect(p.intent).toBe('search-expenses');
    expect(p.partyName?.toLowerCase()).toContain('movistar');
    expect(p.dateRange?.from).toBe('2025-01-01');
    expect(p.dateRange?.to).toBe('2025-12-31');
  });

  it('"facturas a Pedro mayores de 1000€" → invoices + party + amount', () => {
    const p = parseQuery('facturas a Pedro mayores de 1000€', { today: TODAY });
    expect(p.intent).toBe('search-invoices');
    expect(p.partyName).toBe('Pedro');
    expect(p.amountMin).toBe(1000);
  });

  it('"cuánto facturé este trimestre" → calculate o tax-summary', () => {
    const p = parseQuery('cuánto facturé este trimestre', { today: TODAY });
    expect(['calculate', 'tax-summary', 'search-invoices']).toContain(p.intent);
    expect(p.dateRange?.from).toBe('2026-04-01');
    expect(p.dateRange?.to).toBe('2026-06-30');
  });

  it('"gastos de este mes" → mes actual', () => {
    const p = parseQuery('gastos de este mes', { today: TODAY });
    expect(p.dateRange?.humanLabel).toBe('este mes');
    expect(p.dateRange?.from).toBe('2026-05-01');
    expect(p.dateRange?.to).toBe('2026-05-31');
  });

  it('"gastos mes pasado" → mes anterior', () => {
    const p = parseQuery('gastos mes pasado', { today: TODAY });
    expect(p.dateRange?.from).toBe('2026-04-01');
    expect(p.dateRange?.to).toBe('2026-04-30');
  });

  it('"facturas menores de 500"', () => {
    const p = parseQuery('facturas menores de 500', { today: TODAY });
    expect(p.amountMax).toBe(500);
  });

  it('texto sin sentido → intent unknown + confidence baja', () => {
    const p = parseQuery('xyzabc123', { today: TODAY });
    expect(p.intent).toBe('unknown');
    expect(p.confidence).toBeLessThan(50);
  });

  it('confidence sube cuando hay más filtros detectados', () => {
    const p1 = parseQuery('gastos', { today: TODAY });
    const p2 = parseQuery('gastos de comida en febrero a Movistar mayores de 100', {
      today: TODAY,
    });
    expect(p2.confidence).toBeGreaterThan(p1.confidence);
  });

  it('humanInterpretation cita lo encontrado', () => {
    const p = parseQuery('gastos de comida en febrero', { today: TODAY });
    expect(p.humanInterpretation).toContain('COMIDA');
    expect(p.humanInterpretation).toContain('febrero');
  });

  it('detecta intent tax-summary con palabras fiscales', () => {
    const p = parseQuery('mi 303 este trimestre', { today: TODAY });
    expect(p.intent).toBe('tax-summary');
  });

  it('"trimestre pasado" funciona correctamente', () => {
    const p = parseQuery('cuánto facturé el trimestre pasado', { today: TODAY });
    expect(p.dateRange?.from).toBe('2026-01-01');
    expect(p.dateRange?.to).toBe('2026-03-31');
  });

  it('detecta categorías mediante alias (luz, agua, internet → SUMINISTROS)', () => {
    expect(parseQuery('gastos de luz', { today: TODAY }).category).toBe('SUMINISTROS');
    expect(parseQuery('gastos de internet', { today: TODAY }).category).toBe('SUMINISTROS');
  });

  it('detecta categoría hardware con "ordenador"', () => {
    expect(parseQuery('gastos de ordenador', { today: TODAY }).category).toBe('HARDWARE');
  });

  it('preserva rawQuery', () => {
    const q = '  gastos de comida  ';
    const p = parseQuery(q, { today: TODAY });
    expect(p.rawQuery).toBe(q);
  });
});
